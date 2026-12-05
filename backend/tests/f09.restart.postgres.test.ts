import { randomUUID } from 'node:crypto';
import { createServer, request as httpRequest } from 'node:http';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/modules/auth/credentials.ts';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/unsafe');
if (process.env.SYS01_TEST_DATABASE !== 'true' || !['localhost', '127.0.0.1'].includes(url.hostname)
  || url.searchParams.has('host') || !/^\/borrowbase_sys01_f09_[a-z0-9_]+$/.test(url.pathname)) {
  throw new Error('F-09 restart tests require a dedicated disposable local borrowbase_sys01_f09_* database.');
}

const db = new PrismaClient();
const origin = 'http://localhost:5173';
const password = 'f09-restart-synthetic-password';
const suffix = randomUUID();
const userIds: string[] = [];
const assetIds: string[] = [];
let modelId = '';
let borrowerId = '';
let custodianId = '';

type ApiResult = { status: number; body: any; headers: Record<string, string | string[] | undefined> };

async function unusedLoopbackPort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not reserve a loopback test port.');
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return address.port;
}

function delay(ms: number) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function requestApi(port: number, path: string, options: { method?: string; body?: unknown; cookie?: string; csrf?: string } = {}): Promise<ApiResult> {
  const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
  return new Promise((resolve, reject) => {
    const req = httpRequest({ hostname: '127.0.0.1', port, path, method: options.method ?? 'GET', agent: false,
      headers: { Connection: 'close', ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
        ...(options.cookie ? { Cookie: options.cookie } : {}), ...(options.csrf ? { Origin: origin, 'X-CSRF-Token': options.csrf } : {}) } }, response => {
      const chunks: Buffer[] = [];
      response.on('data', chunk => chunks.push(Buffer.from(chunk)));
      response.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: response.statusCode ?? 0, body: text ? JSON.parse(text) : undefined, headers: response.headers });
      });
    });
    req.once('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function startApi(port: number): Promise<ChildProcess> {
  const child = spawn(process.execPath, ['backend/src/server.ts'], { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'], env: {
    ...process.env, NODE_ENV: 'test', BORROWBASE_E2E_LOOPBACK: 'true', PORT: String(port), APP_ORIGIN: origin,
    CSRF_SECRET: 'f09-restart-test-secret-at-least-thirty-two-bytes', DATABASE_URL: url.toString()
  } });
  const output: string[] = [];
  child.stdout?.on('data', chunk => output.push(String(chunk)));
  child.stderr?.on('data', chunk => output.push(String(chunk)));
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`API exited before readiness: ${output.join('').replaceAll(password, '[redacted]')}`);
    try {
      const ready = await requestApi(port, '/api/ready');
      if (ready.status === 200 && ready.body?.status === 'ready') return child;
    } catch { /* The owned child is still starting. */ }
    await delay(50);
  }
  child.kill('SIGTERM');
  throw new Error(`Timed out waiting for owned API readiness: ${output.join('').replaceAll(password, '[redacted]')}`);
}

async function stopApi(child: ChildProcess) {
  if (child.exitCode !== null) return;
  const pid = child.pid;
  const stopped = async (attempts: number) => {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try { process.kill(pid!, 0); } catch (error: any) { if (error?.code === 'ESRCH') return true; throw error; }
      await delay(50);
    }
    return false;
  };
  child.kill('SIGTERM');
  const stoppedGracefully = await stopped(40);
  if (stoppedGracefully) return;
  // Windows does not reliably deliver SIGTERM to a detached Node child. This
  // fallback targets only the ChildProcess created by this test and is bounded.
  child.kill('SIGKILL');
  const stoppedForcibly = await stopped(60);
  if (!stoppedForcibly) throw new Error(`Owned API process ${child.pid} did not terminate.`);
}

async function login(port: number, email: string) {
  const response = await requestApi(port, '/api/v1/auth/login', { method: 'POST', body: { email, password }, csrf: 'login' });
  expect(response.status).toBe(200);
  const cookie = response.headers['set-cookie'];
  const session = (Array.isArray(cookie) ? cookie[0] : cookie)?.split(';')[0];
  if (!session) throw new Error('The API login response did not set a session cookie.');
  return { cookie: session, csrf: response.body.data.csrfToken as string };
}

beforeAll(async () => {
  await db.$connect();
  const identity = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  expect(identity[0]!.name).toMatch(/^borrowbase_sys01_f09_/);
  const passwordHash = await hashPassword(password);
  const borrower = await db.user.create({ data: { normalizedEmail: `restart-borrower-${suffix}@example.test`, displayName: 'Restart Borrower', role: 'BORROWER', passwordHash } });
  const custodian = await db.user.create({ data: { normalizedEmail: `restart-custodian-${suffix}@example.test`, displayName: 'Restart Custodian', role: 'CUSTODIAN', passwordHash } });
  borrowerId = borrower.id; custodianId = custodian.id; userIds.push(borrower.id, custodian.id);
  modelId = (await db.equipmentModel.create({ data: { name: `F09 Restart ${suffix}`, category: 'Restart test' } })).id;
});

afterAll(async () => {
  try {
    await db.loan.deleteMany({ where: { assetId: { in: assetIds } } });
    await db.borrowRequest.deleteMany({ where: { assetId: { in: assetIds } } });
    await db.asset.deleteMany({ where: { id: { in: assetIds } } });
    await db.session.deleteMany({ where: { userId: { in: userIds } } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    if (modelId) await db.equipmentModel.delete({ where: { id: modelId } });
  } finally { await db.$disconnect(); }
});

describe('TEST-F09-06/TEST-F05-11 actual API restart persistence', () => {
  it('persists returned history and actor attribution across a terminated and replaced API process', async () => {
    const port = await unusedLoopbackPort();
    const asset = await db.asset.create({ data: { assetCode: `F09-RESTART-${suffix}`, equipmentModelId: modelId } });
    assetIds.push(asset.id);
    let firstApi: ChildProcess | undefined;
    let secondApi: ChildProcess | undefined;
    try {
      firstApi = await startApi(port);
      const initialPid = firstApi.pid;
      expect(initialPid).toEqual(expect.any(Number));
      const borrower = await login(port, `restart-borrower-${suffix}@example.test`);
      const created = await requestApi(port, '/api/v1/borrow-requests', { method: 'POST', body: { assetId: asset.id }, cookie: borrower.cookie, csrf: borrower.csrf });
      expect(created.status).toBe(201);
      const custodian = await login(port, `restart-custodian-${suffix}@example.test`);
      const checkout = await requestApi(port, `/api/v1/custodian/borrow-requests/${created.body.data.id}/checkout`, { method: 'POST', body: {}, cookie: custodian.cookie, csrf: custodian.csrf });
      expect(checkout.status).toBe(201);
      const returned = await requestApi(port, `/api/v1/custodian/loans/${checkout.body.data.loan.id}/return`, { method: 'POST', body: {}, cookie: custodian.cookie, csrf: custodian.csrf });
      expect(returned.status).toBe(200);
      const saved = await db.loan.findUniqueOrThrow({ where: { id: checkout.body.data.loan.id } });
      expect(saved.returnedAt).not.toBeNull();
      expect(saved.returnedById).toBe(custodianId);

      const historicalAsset = await db.asset.create({ data: { assetCode: `F09-HISTORICAL-${suffix}`, equipmentModelId: modelId } });
      assetIds.push(historicalAsset.id);
      const historicalRequest = await db.borrowRequest.create({ data: { assetId: historicalAsset.id, borrowerId, status: 'FULFILLED', fulfilledAt: new Date('2026-01-01T00:00:00.000Z') } });
      const historical = await db.loan.create({ data: { assetId: historicalAsset.id, borrowerId, borrowRequestId: historicalRequest.id, checkedOutById: custodianId,
        checkedOutAt: new Date('2026-01-01T00:00:00.000Z'), dueAt: new Date('2026-01-08T00:00:00.000Z'), returnedAt: new Date('2026-01-09T00:00:00.000Z'), returnedById: null } });

      const activeAsset = await db.asset.create({ data: { assetCode: `F09-ACTIVE-${suffix}`, equipmentModelId: modelId } });
      assetIds.push(activeAsset.id);
      const activeRequest = await requestApi(port, '/api/v1/borrow-requests', { method: 'POST', body: { assetId: activeAsset.id }, cookie: borrower.cookie, csrf: borrower.csrf });
      expect(activeRequest.status).toBe(201);
      const activeCheckout = await requestApi(port, `/api/v1/custodian/borrow-requests/${activeRequest.body.data.id}/checkout`, { method: 'POST', body: {}, cookie: custodian.cookie, csrf: custodian.csrf });
      expect(activeCheckout.status).toBe(201);
      const beforeBorrowerHistory = await requestApi(port, '/api/v1/me/loan-history', { cookie: borrower.cookie });
      const beforeCustodianHistory = await requestApi(port, '/api/v1/custodian/loan-history', { cookie: custodian.cookie });
      expect(beforeBorrowerHistory.status).toBe(200);
      expect(beforeCustodianHistory.status).toBe(200);
      expect(beforeBorrowerHistory.body.data.items.map((item: { id: string }) => item.id)).toContain(saved.id);
      expect(beforeCustodianHistory.body.data.items.map((item: { id: string }) => item.id)).toContain(saved.id);

      await stopApi(firstApi);
      expect(() => process.kill(initialPid!, 0)).toThrow();
      secondApi = await startApi(port);
      expect(secondApi.pid).toEqual(expect.any(Number));
      expect(secondApi.pid).not.toBe(initialPid);
      const restartedBorrower = await login(port, `restart-borrower-${suffix}@example.test`);
      const restartedCustodian = await login(port, `restart-custodian-${suffix}@example.test`);
      const borrowerHistory = await requestApi(port, '/api/v1/me/loan-history', { cookie: restartedBorrower.cookie });
      const custodianHistory = await requestApi(port, '/api/v1/custodian/loan-history', { cookie: restartedCustodian.cookie });
      expect(borrowerHistory.status).toBe(200);
      expect(custodianHistory.status).toBe(200);
      expect(borrowerHistory.body.data).toEqual(beforeBorrowerHistory.body.data);
      expect(custodianHistory.body.data).toEqual(beforeCustodianHistory.body.data);
      const borrowerActive = await requestApi(port, '/api/v1/me/loans', { cookie: restartedBorrower.cookie });
      const custodianActive = await requestApi(port, '/api/v1/custodian/loans', { cookie: restartedCustodian.cookie });
      expect(borrowerActive.status).toBe(200);
      expect(custodianActive.status).toBe(200);
      for (const response of [borrowerActive, custodianActive]) {
        const ids = response.body.data.items.map((item: { id: string }) => item.id);
        expect(ids).toContain(activeCheckout.body.data.loan.id);
        expect(ids).not.toContain(saved.id);
        expect(ids).not.toContain(historical.id);
      }
      expect(borrowerHistory.body.data.items).toContainEqual(expect.objectContaining({ id: saved.id, borrowRequestId: saved.borrowRequestId,
        checkedOutAt: saved.checkedOutAt.toISOString(), dueAt: saved.dueAt!.toISOString(), returnedAt: saved.returnedAt!.toISOString(),
        checkedOutBy: { id: custodianId, displayName: 'Restart Custodian' }, returnedBy: { id: custodianId, displayName: 'Restart Custodian' } }));
      expect(custodianHistory.body.data.items).toContainEqual(expect.objectContaining({ id: saved.id, borrower: { id: borrowerId, displayName: 'Restart Borrower' },
        checkedOutBy: { id: custodianId, displayName: 'Restart Custodian' }, returnedBy: { id: custodianId, displayName: 'Restart Custodian' } }));
      expect(borrowerHistory.body.data.items).toContainEqual(expect.objectContaining({ id: historical.id, returnedBy: null }));
      expect(custodianHistory.body.data.items).toContainEqual(expect.objectContaining({ id: historical.id, returnedBy: null }));
      const evidence = { initialPid, restartedPid: secondApi.pid, loanId: saved.id, requestId: saved.borrowRequestId,
        returnedAt: saved.returnedAt!.toISOString(), currentReturnedBy: true, historicalNullReturnedBy: true };
      mkdirSync('.playwright-private', { recursive: true });
      writeFileSync('.playwright-private/f09-restart-persistence.json', JSON.stringify(evidence, null, 2));
      console.log(`F09_RESTART ${JSON.stringify(evidence)}`);
    } finally {
      if (firstApi) await stopApi(firstApi);
      if (secondApi) await stopApi(secondApi);
    }
  }, 30000);
});
