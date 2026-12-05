import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/modules/auth/credentials.ts';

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
  const checkedOutAt = new Date('2026-01-01T00:00:00.000Z');
  const duePast = new Date('2026-01-08T00:00:00.000Z');
  const dueFuture = new Date('2099-01-08T00:00:00.000Z');
  const requests = Array.from({ length: 500 }, (_, index) => ({ id: randomUUID(), assetId: assetIds[index < 20 ? 60 + index : index % 100]!,
    borrowerId: index < 10 ? users.borrowerA!.id : index < 20 ? users.borrowerB!.id : index % 2 ? users.borrowerA!.id : users.borrowerB!.id,
    status: 'FULFILLED' as const, fulfilledAt: checkedOutAt }));
  await db.borrowRequest.createMany({ data: requests });
  await db.loan.createMany({ data: requests.map((request, index) => ({ borrowRequestId: request.id, assetId: request.assetId, borrowerId: request.borrowerId,
    checkedOutById: index % 2 ? users.custodianA!.id : users.custodianB!.id, checkedOutAt, dueAt: index < 10 ? duePast : dueFuture,
    ...(index >= 20 ? { returnedAt: new Date('2026-01-09T00:00:00.000Z'), returnedById: users.custodianA!.id } : {}) })) });
  expect(await db.asset.count()).toBe(100);
  expect(await db.loan.count()).toBe(500);
  expect(await db.loan.count({ where: { returnedAt: null } })).toBe(20);
  expect(await db.loan.count({ where: { returnedAt: { not: null } } })).toBe(480);
  expect(await db.loan.count({ where: { returnedAt: null, dueAt: { lt: new Date() } } })).toBe(10);
  expect(new Set((await db.loan.findMany({ where: { returnedAt: null }, select: { assetId: true } })).map(loan => loan.assetId)).size).toBe(20);
});

afterAll(async () => {
  try {
    await db.loan.deleteMany({ where: { assetId: { in: assetIds } } }); await db.borrowRequest.deleteMany({ where: { assetId: { in: assetIds } } });
    await db.asset.deleteMany({ where: { id: { in: assetIds } } }); await db.session.deleteMany({ where: { userId: { in: Object.values(users).map(user => user.id) } } });
    await db.user.deleteMany({ where: { id: { in: Object.values(users).map(user => user.id) } } }); await db.equipmentModel.deleteMany({ where: { id: { in: modelIds } } });
  } finally { await db.$disconnect(); }
});

describe('TEST-F10-06 NFR-05 actual HTTP performance', () => {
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
        { name: 'catalog', path: '/api/v1/assets', readers: [borrowerA.cookie, borrowerB.cookie], validate: (body: any) => body.data.items.length === 100 && body.data.items.filter((item: any) => item.available).length === 60 },
        { name: 'borrower-loans', path: '/api/v1/me/loans', readers: [borrowerA.cookie, borrowerB.cookie], validate: (body: any) => body.data.items.length === 10 && body.data.items.every((item: any) => item.overdue === (item.borrowerId === undefined ? item.dueAt === '2026-01-08T00:00:00.000Z' : true)) },
        { name: 'custodian-loans', path: '/api/v1/custodian/loans', readers: [custodianA.cookie, custodianB.cookie], validate: (body: any) => body.data.items.length === 20 && body.data.items.filter((item: any) => item.overdue).length === 10 },
        { name: 'inventory-report', path: '/api/v1/custodian/reports/inventory', readers: [custodianA.cookie, custodianB.cookie], validate: (body: any) => JSON.stringify(body.data) === JSON.stringify({ totalAssets: 100, byCategory: ['NFR-05 A', 'NFR-05 B', 'NFR-05 C', 'NFR-05 D'].map(category => ({ category, count: 25 })), byServiceability: { SERVICEABLE: 80, MAINTENANCE: 10, RETIRED: 10 }, availableAssets: 60, activeLoans: 20, overdueLoans: 10 }) }
      ];
      const evidence: Record<string, { timings: number[]; p95: number; unexpectedErrors: Array<{ status: number }> }> = {};
      for (const current of cases) {
        const call = async (index: number, collect: boolean) => {
          const result = await get(apiPort, current.path, current.readers[index % 2]!);
          if (result.status !== 200 || !current.validate(result.body)) throw new Error(`${current.name} unexpected result (${result.status}).`);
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
