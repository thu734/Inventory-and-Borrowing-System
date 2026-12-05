import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/modules/auth/credentials.ts';
import { deriveLoanStatus } from '../src/modules/custodian/custodian.rules.ts';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/unsafe');
if (process.env.SYS01_TEST_DATABASE !== 'true' || !['localhost', '127.0.0.1'].includes(url.hostname)
  || url.searchParams.has('host') || !/^\/borrowbase_sys01_nfr05_[a-z0-9_]+$/.test(url.pathname)) {
  throw new Error('NFR-05 requires a dedicated disposable local borrowbase_sys01_nfr05_* database.');
}
const db = new PrismaClient();
const origin = 'http://localhost:5173';
const password = 'nfr05-synthetic-password';
const suffix = randomUUID();
let modelIds: string[] = [];
let assetIds: string[] = [];
let users: Record<string, { id: string; email: string }> = {};
let oracle: { catalog: unknown; borrowerA: unknown; borrowerB: unknown; custodian: unknown; report: unknown };
const matches = (body: unknown, expected: unknown) => isDeepStrictEqual(body, { data: expected });

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function port() {
  const server = createServer(); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('No loopback port was allocated.');
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return address.port;
}
async function startApi(apiPort: number) {
  const child = spawn(process.execPath, ['backend/src/server.ts'], { cwd: process.cwd(), stdio: ['ignore', 'ignore', 'ignore'], env: {
    ...process.env, NODE_ENV: 'test', BORROWBASE_E2E_LOOPBACK: 'true', PORT: String(apiPort), APP_ORIGIN: origin,
    CSRF_SECRET: 'nfr05-http-test-secret-at-least-thirty-two-bytes', DATABASE_URL: url.toString()
  } });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) throw new Error('NFR-05 owned API exited before readiness.');
    try { if ((await fetch(`http://127.0.0.1:${apiPort}/api/ready`)).status === 200) return child; } catch { /* starting */ }
    await delay(50);
  }
  child.kill('SIGTERM'); throw new Error('NFR-05 owned API did not become ready.');
}
async function stopApi(child: ChildProcess | undefined) {
  if (!child || child.exitCode !== null) return;
  const stopped = async (attempts: number) => {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try { process.kill(child.pid!, 0); } catch (error: any) { if (error?.code === 'ESRCH') return true; throw error; }
      await delay(50);
    }
    return false;
  };
  child.kill('SIGTERM');
  const stoppedGracefully = await stopped(40);
  if (stoppedGracefully) return;
  child.kill('SIGKILL');
  const stoppedForcibly = await stopped(60);
  if (!stoppedForcibly) throw new Error('NFR-05 owned API did not terminate.');
}
async function login(apiPort: number, email: string) {
  const response = await fetch(`http://127.0.0.1:${apiPort}/api/v1/auth/login`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const body = await response.json();
  if (response.status !== 200) throw new Error(`NFR-05 login failed with ${response.status}: ${body?.error?.code ?? 'unknown'}`);
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('NFR-05 login did not provide a cookie.');
  return { cookie, csrf: body.data.csrfToken as string };
}
async function get(apiPort: number, path: string, cookie: string) {
  const started = performance.now();
  const response = await fetch(`http://127.0.0.1:${apiPort}${path}`, { headers: { Cookie: cookie, Connection: 'close' } });
  const body = await response.json();
  return { elapsed: performance.now() - started, status: response.status, body };
}

beforeAll(async () => {
  await db.$connect();
  const actual = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  expect(actual[0]!.name).toMatch(/^borrowbase_sys01_nfr05_/);
  const passwordHash = await hashPassword(password);
  for (const [key, role] of [['borrowerA', 'BORROWER'], ['borrowerB', 'BORROWER'], ['custodianA', 'CUSTODIAN'], ['custodianB', 'CUSTODIAN']] as const) {
    const email = `${key.toLowerCase()}-${suffix}@example.test`;
    const user = await db.user.create({ data: { normalizedEmail: email, displayName: key, role, passwordHash } });
    users[key] = { id: user.id, email };
  }
  for (const category of ['NFR-05 A', 'NFR-05 B', 'NFR-05 C', 'NFR-05 D']) {
    modelIds.push((await db.equipmentModel.create({ data: { name: `${category} ${suffix}`, category } })).id);
  }
  const assets = await db.asset.createManyAndReturn({ data: Array.from({ length: 100 }, (_, index) => ({
    assetCode: `NFR05-${suffix}-${String(index).padStart(3, '0')}`, equipmentModelId: modelIds[index % modelIds.length]!,
    serviceability: index < 80 ? 'SERVICEABLE' : index < 90 ? 'MAINTENANCE' : 'RETIRED'
  })) });
  assetIds = assets.map(asset => asset.id);
  const reference = Date.now();
  const hour = 60 * 60 * 1000;
  const checkoutTime = (index: number) => new Date(reference - (index < 10 ? 240 : index < 20 ? 24 : 720) * hour);
  const requests = Array.from({ length: 500 }, (_, index) => ({ id: randomUUID(), assetId: assetIds[index < 20 ? 60 + index : index % 100]!,
    borrowerId: index < 10 ? users.borrowerA!.id : index < 20 ? users.borrowerB!.id : index % 2 ? users.borrowerA!.id : users.borrowerB!.id,
    status: 'FULFILLED' as const, fulfilledAt: checkoutTime(index) }));
  await db.borrowRequest.createMany({ data: requests });
  await db.loan.createMany({ data: requests.map((request, index) => ({ borrowRequestId: request.id, assetId: request.assetId, borrowerId: request.borrowerId,
    checkedOutById: index % 2 ? users.custodianA!.id : users.custodianB!.id, checkedOutAt: checkoutTime(index), dueAt: new Date(checkoutTime(index).getTime() + 168 * hour),
    ...(index >= 20 ? { returnedAt: new Date(checkoutTime(index).getTime() + 48 * hour), returnedById: users.custodianA!.id } : {}) })) });
  expect(await db.asset.count()).toBe(100);
  expect(await db.loan.count()).toBe(500);
  expect(await db.loan.count({ where: { returnedAt: null } })).toBe(20);
  expect(await db.loan.count({ where: { returnedAt: { not: null } } })).toBe(480);
  expect(await db.loan.count({ where: { returnedAt: null, dueAt: { lt: new Date() } } })).toBe(10);
  expect(new Set((await db.loan.findMany({ where: { returnedAt: null }, select: { assetId: true } })).map(loan => loan.assetId)).size).toBe(20);
  const persisted = await db.loan.findMany({ include: { asset: { include: { equipmentModel: true } }, borrower: true } });
  expect(persisted).toHaveLength(500);
  for (const loan of persisted) {
    expect(loan.dueAt!.getTime() - loan.checkedOutAt.getTime()).toBe(168 * hour);
    if (loan.returnedAt) expect(loan.returnedAt.getTime()).toBeGreaterThanOrEqual(loan.checkedOutAt.getTime());
  }
  const active = persisted.filter(loan => loan.returnedAt === null).sort((a, b) => b.checkedOutAt.getTime() - a.checkedOutAt.getTime() || b.id.localeCompare(a.id));
  expect(active.filter(loan => loan.dueAt!.getTime() < reference)).toHaveLength(10);
  expect(active.every(loan => Math.abs(loan.dueAt!.getTime() - reference) >= 72 * hour)).toBe(true);
  const boundary = active[0]!.dueAt!;
  expect(deriveLoanStatus(boundary, null, new Date(boundary.getTime() - 1)).overdue).toBe(false);
  expect(deriveLoanStatus(boundary, null, boundary).overdue).toBe(false);
  expect(deriveLoanStatus(boundary, null, new Date(boundary.getTime() + 1)).overdue).toBe(true);
  const catalogRows = await db.asset.findMany({ include: { equipmentModel: true } });
  const catalog = catalogRows.map(a => ({ id: a.id, assetCode: a.assetCode, modelName: a.equipmentModel.name, category: a.equipmentModel.category,
    serviceability: a.serviceability, available: a.serviceability === 'SERVICEABLE' && !active.some(l => l.assetId === a.id) }))
    .sort((a, b) => a.assetCode.localeCompare(b.assetCode) || a.id.localeCompare(b.id));
  const borrowedAsset = (loan: typeof active[number]) => ({ id: loan.asset.id, assetCode: loan.asset.assetCode, modelName: loan.asset.equipmentModel.name, category: loan.asset.equipmentModel.category });
  const borrowed = (loan: typeof active[number]) => ({ id: loan.id, borrowRequestId: loan.borrowRequestId, checkedOutAt: loan.checkedOutAt.toISOString(), dueAt: loan.dueAt!.toISOString(), overdue: loan.dueAt!.getTime() < reference, asset: borrowedAsset(loan) });
  oracle = {
    catalog: { items: catalog },
    borrowerA: { items: active.filter(l => l.borrowerId === users.borrowerA!.id).map(borrowed) },
    borrowerB: { items: active.filter(l => l.borrowerId === users.borrowerB!.id).map(borrowed) },
    custodian: { items: active.map(l => ({ ...borrowed(l), borrower: { id: l.borrower.id, displayName: l.borrower.displayName }, asset: catalog.find(a => a.id === l.assetId)! })) },
    report: { totalAssets: 100, byCategory: ['NFR-05 A', 'NFR-05 B', 'NFR-05 C', 'NFR-05 D'].map(category => ({ category, count: 25 })), byServiceability: { SERVICEABLE: 80, MAINTENANCE: 10, RETIRED: 10 }, availableAssets: 60, activeLoans: 20, overdueLoans: 10 }
  };
});

afterAll(async () => {
  try {
    await db.loan.deleteMany({ where: { assetId: { in: assetIds } } }); await db.borrowRequest.deleteMany({ where: { assetId: { in: assetIds } } });
    await db.asset.deleteMany({ where: { id: { in: assetIds } } }); await db.session.deleteMany({ where: { userId: { in: Object.values(users).map(user => user.id) } } });
    await db.user.deleteMany({ where: { id: { in: Object.values(users).map(user => user.id) } } }); await db.equipmentModel.deleteMany({ where: { id: { in: modelIds } } });
  } finally { await db.$disconnect(); }
});

describe('TEST-F10-06 NFR-05 actual HTTP performance', () => {
  it('rejects foreign, duplicated, wrong-membership, incorrect field and aggregate responses', () => {
    const a = structuredClone(oracle.borrowerA) as { items: any[] };
    const b = structuredClone(oracle.borrowerB) as { items: any[] };
    expect(matches({ data: { items: Array(10).fill(b.items[0]) } }, a)).toBe(false);
    const duplicate = structuredClone(a); duplicate.items[1] = duplicate.items[0];
    expect(matches({ data: duplicate }, a)).toBe(false);
    const foreign = structuredClone(a); foreign.items[0] = b.items[0];
    expect(matches({ data: foreign }, a)).toBe(false);
    const overdue = structuredClone(a); overdue.items[0].overdue = !overdue.items[0].overdue;
    expect(matches({ data: overdue }, a)).toBe(false);
    const catalog = structuredClone(oracle.catalog) as { items: any[] }; catalog.items[0].available = !catalog.items[0].available;
    expect(matches({ data: catalog }, oracle.catalog)).toBe(false);
    const report = structuredClone(oracle.report) as { activeLoans: number }; report.activeLoans++;
    expect(matches({ data: report }, oracle.report)).toBe(false);
    expect(matches({ data: a }, oracle.borrowerA)).toBe(true);
  });
  it('measures the four contract endpoints with two authenticated readers and records every response', async () => {
    const apiPort = await port(); let api: ChildProcess | undefined;
    try {
      api = await startApi(apiPort);
      // Login/setup is deliberately outside the timed workload; readers are
      // paired only once authenticated endpoint measurement begins.
      const borrowerA = await login(apiPort, users.borrowerA!.email);
      const borrowerB = await login(apiPort, users.borrowerB!.email);
      const custodianA = await login(apiPort, users.custodianA!.email);
      const custodianB = await login(apiPort, users.custodianB!.email);
      const cases = [
        { name: 'catalog', path: '/api/v1/assets', readers: [borrowerA.cookie, borrowerB.cookie], expected: [oracle.catalog, oracle.catalog] },
        { name: 'borrower-loans', path: '/api/v1/me/loans', readers: [borrowerA.cookie, borrowerB.cookie], expected: [oracle.borrowerA, oracle.borrowerB] },
        { name: 'custodian-loans', path: '/api/v1/custodian/loans', readers: [custodianA.cookie, custodianB.cookie], expected: [oracle.custodian, oracle.custodian] },
        { name: 'inventory-report', path: '/api/v1/custodian/reports/inventory', readers: [custodianA.cookie, custodianB.cookie], expected: [oracle.report, oracle.report] }
      ];
      const evidence: Record<string, { timings: number[]; p95: number; unexpectedErrors: Array<{ status: number }> }> = {};
      for (const current of cases) {
        const call = async (index: number, collect: boolean) => {
          const result = await get(apiPort, current.path, current.readers[index % 2]!);
          if (result.status !== 200 || !matches(result.body, current.expected[index % 2])) throw new Error(`${current.name} unexpected result (${result.status}).`);
          return collect ? result.elapsed : undefined;
        };
        for (let index = 0; index < 10; index += 2) await Promise.all([call(index, false), call(index + 1, false)]);
        const timings: number[] = [];
        for (let index = 0; index < 100; index += 2) timings.push(...(await Promise.all([call(index, true), call(index + 1, true)]) as number[]));
        const sorted = [...timings].sort((a, b) => a - b); evidence[current.name] = { timings, p95: sorted[94]!, unexpectedErrors: [] };
        expect(sorted[94]).toBeLessThanOrEqual(1000);
      }
      mkdirSync('.playwright-private', { recursive: true }); writeFileSync('.playwright-private/nfr05-http-performance.json', JSON.stringify(evidence, null, 2));
      expect(Object.values(evidence).every(result => result.unexpectedErrors.length === 0)).toBe(true);
      console.log(`NFR05_HTTP ${JSON.stringify(Object.fromEntries(Object.entries(evidence).map(([name, result]) => [name, { samples: result.timings.length, p95: result.p95, unexpectedErrors: result.unexpectedErrors.length }])))}`);
    } finally { await stopApi(api); }
  }, 120000);
});
