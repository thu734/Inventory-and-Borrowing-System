import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp, finishApp } from '../src/app.ts';
import { hashPassword } from '../src/modules/auth/credentials.ts';
import { PrismaAuthStore } from '../src/modules/auth/auth.store.ts';
import { mountCustodianRoutes } from '../src/modules/custodian/custodian.routes.ts';
import { PrismaCustodianStore } from '../src/modules/custodian/custodian.store.ts';
import { assertLocalDockerEndpoint, assertOwnedContainer } from '../../scripts/postgres-safety.mjs';

// This test is started only by the guarded runner, which rejects inherited F10_OWNED_* values.
const id = process.env.F10_OWNED_CONTAINER ?? '', nonce = process.env.F10_OWNED_NONCE ?? '';
if (!/^[a-f0-9]{64}$/.test(id) || !/^[a-f0-9]{24}$/.test(nonce) || process.env.SYS01_TEST_DATABASE !== 'true') throw new Error('Missing runner ownership proof');
const database = `borrowbase_sys01_f10_fault_${nonce}`;
const image = 'postgres:16@sha256:63e83b5a3dc36a917dccb76fe1bd2ac51f1ec9c1deb47ff20d4f04233bf6eae9';
const docker = (...args: string[]) => execFileSync('docker', args, { encoding: 'utf8', timeout: 30000 }).trim();
function verifyContainer() {
  assertLocalDockerEndpoint(docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'));
  const container = JSON.parse(docker('inspect', id))[0];
  assertOwnedContainer(container, id, `borrowbase-wp01-${nonce}`, 'org.borrowbase.wp01.owner', nonce, image);
  const bindings = container.NetworkSettings.Ports['5432/tcp'];
  if (bindings?.length !== 1 || bindings[0].HostIp !== '127.0.0.1' || !/^\d+$/.test(bindings[0].HostPort)) throw new Error('Unsafe container binding');
  const url = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/unsafe');
  if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.port !== bindings[0].HostPort || url.username !== 'postgres' || !/^[a-f0-9]{48}$/.test(url.password) || url.pathname !== `/${database}` || url.search !== '?schema=public' || url.hash) throw new Error('Refusing unowned database target');
}
verifyContainer();
const internalIdentity = docker('exec', id, 'psql', '-XAt', '-U', 'postgres', '-d', database, '-c', 'SELECT current_database(), current_user, (pg_control_system()).system_identifier');
if (!new RegExp(`^${database}\\|postgres\\|[0-9]+$`).test(internalIdentity)) throw new Error('Unexpected internal database identity');
const db = new PrismaClient();
const origin = 'http://localhost:5173', password = 'f10-owned-fault-fixture', suffix = randomUUID();
const email = `fault-${suffix}@example.test`;
const auth = createApp({ store: new PrismaAuthStore(db), origin, csrfSecret: 'f10-owned-fault-test-secret-at-least-32', secureCookies: false });
mountCustodianRoutes(auth, new PrismaCustodianStore(db));
const app = finishApp(auth.app);
let verified = false;
async function triggers(client: Pick<PrismaClient, '$queryRaw'>) {
  return client.$queryRaw<{ name: string; enabled: string; function_name: string }[]>`SELECT t.tgname AS name, t.tgenabled::text AS enabled, p.proname AS function_name FROM pg_trigger t JOIN pg_proc p ON p.oid=t.tgfoid WHERE t.tgrelid='"Loan"'::regclass AND NOT t.tgisinternal ORDER BY t.tgname`;
}
beforeAll(async () => {
  const [identity] = await db.$queryRaw<{ name: string; role: string; system_id: string }[]>`SELECT current_database() AS name, current_user AS role, (pg_control_system()).system_identifier::text AS system_id`;
  if (`${identity?.name}|${identity?.role}|${identity?.system_id}` !== internalIdentity) throw new Error('TCP database identity mismatch');
  const rows = await triggers(db);
  if (rows.filter(row => row.name === 'Loan_dueAt_writer_guard' && row.enabled === 'O' && row.function_name === 'Loan_fill_missing_dueAt').length !== 1) throw new Error('Expected F-06 trigger is not enabled');
  verifyContainer(); verified = true;
  console.log(`F10 fault ownership verified: container ${id.slice(0, 12)}, database ${database}, role postgres, loopback binding and PostgreSQL system ID matched`);
});
afterAll(async () => { await db.$disconnect(); });

it('TEST-F10-03: real persisted invalid active due date fails safely and F-06 enforcement is restored', async () => {
  if (!verified) throw new Error('Ownership not verified');
  const userIds: string[] = [], modelIds: string[] = [], assetIds: string[] = [], requestIds: string[] = [], loanIds: string[] = [];
  let initialTriggers: Awaited<ReturnType<typeof triggers>> = [];
  try {
    verifyContainer();
    initialTriggers = await triggers(db);
    const custodian = await db.user.create({ data: { normalizedEmail: email, displayName: 'Fault Custodian', role: 'CUSTODIAN', passwordHash: await hashPassword(password) } }); userIds.push(custodian.id);
    const borrower = await db.user.create({ data: { normalizedEmail: `borrower-${suffix}@example.test`, displayName: 'Fault Borrower', role: 'BORROWER', passwordHash: await hashPassword(password) } }); userIds.push(borrower.id);
    const model = await db.equipmentModel.create({ data: { name: `Fault ${suffix}`, category: 'Fault' } }); modelIds.push(model.id);
    const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: `FAULT-${suffix}` } }); assetIds.push(asset.id);
    const checkedOutAt = new Date('2020-01-01T00:00:00Z');
    const borrowing = await db.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: asset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } }); requestIds.push(borrowing.id);
    const agent = request.agent(app);
    expect((await agent.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
    const invalidId = randomUUID(); loanIds.push(invalidId);
    await db.$transaction(async tx => {
      await tx.$executeRaw`SET LOCAL statement_timeout = '5s'`;
      await tx.$executeRaw`ALTER TABLE "Loan" DISABLE TRIGGER "Loan_dueAt_writer_guard"`;
      const disabled = await triggers(tx as unknown as PrismaClient);
      expect(disabled).toEqual(initialTriggers.map(row => row.name === 'Loan_dueAt_writer_guard' ? { ...row, enabled: 'D' } : row));
      await tx.loan.create({ data: { id: invalidId, borrowerId: borrower.id, assetId: asset.id, borrowRequestId: borrowing.id, checkedOutById: custodian.id, checkedOutAt, dueAt: null } });
      const row = await tx.loan.findUniqueOrThrow({ where: { id: invalidId } });
      expect(row.dueAt).toBeNull(); expect(row.returnedAt).toBeNull();
      await tx.$executeRaw`ALTER TABLE "Loan" ENABLE TRIGGER "Loan_dueAt_writer_guard"`;
      expect(await triggers(tx as unknown as PrismaClient)).toEqual(initialTriggers);
    }, { timeout: 15000 });
    expect(await triggers(db)).toEqual(initialTriggers);
    const persisted = await db.loan.findUniqueOrThrow({ where: { id: invalidId } });
    expect(persisted.dueAt).toBeNull(); expect(persisted.returnedAt).toBeNull();
    const before = await Promise.all([db.equipmentModel.findMany(), db.asset.findMany(), db.borrowRequest.findMany(), db.loan.findMany()]);
    const response = await agent.get('/api/v1/custodian/reports/inventory');
    expect(response.status).toBe(500); expect(response.body.data).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toMatch(/dueAt|Loan|postgres|database/i);
    expect(await Promise.all([db.equipmentModel.findMany(), db.asset.findMany(), db.borrowRequest.findMany(), db.loan.findMany()])).toEqual(before);
    await db.loan.delete({ where: { id: invalidId } });
    expect(await db.loan.count({ where: { returnedAt: null, dueAt: null } })).toBe(0);
    const normalId = randomUUID(); loanIds.push(normalId);
    const normal = await db.loan.create({ data: { id: normalId, borrowerId: borrower.id, assetId: asset.id, borrowRequestId: borrowing.id, checkedOutById: custodian.id, checkedOutAt, dueAt: null } });
    expect(normal.dueAt?.getTime()).toBe(checkedOutAt.getTime() + 168 * 60 * 60 * 1000);
    expect(await triggers(db)).toEqual(initialTriggers);
    console.log('F10 fault PASS: persisted active NULL; restored exact trigger; sanitized HTTP 500; no report data or domain writes; invalid row removed; normal F-06 enforcement verified');
  } finally {
    verifyContainer();
    if (initialTriggers.length) {
      const current = await triggers(db);
      if (current.some(row => row.name === 'Loan_dueAt_writer_guard' && row.enabled === 'D')) await db.$executeRaw`ALTER TABLE "Loan" ENABLE TRIGGER "Loan_dueAt_writer_guard"`;
      expect(await triggers(db)).toEqual(initialTriggers);
    }
    await db.loan.deleteMany({ where: { id: { in: loanIds } } });
    await db.borrowRequest.deleteMany({ where: { id: { in: requestIds } } });
    await db.asset.deleteMany({ where: { id: { in: assetIds } } });
    await db.equipmentModel.deleteMany({ where: { id: { in: modelIds } } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    expect(await db.loan.count({ where: { returnedAt: null, dueAt: null } })).toBe(0);
  }
}, 60000);
