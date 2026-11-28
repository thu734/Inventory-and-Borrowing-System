import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, finishApp } from '../src/app.ts';
import { PrismaAuthStore } from '../src/modules/auth/auth.store.ts';
import { hashPassword } from '../src/modules/auth/credentials.ts';
import { mountCustodianRoutes } from '../src/modules/custodian/custodian.routes.ts';
import { PrismaCustodianStore } from '../src/modules/custodian/custodian.store.ts';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/unsafe');
if (process.env.SYS01_TEST_DATABASE !== 'true' || !['localhost', '127.0.0.1'].includes(url.hostname)
  || url.searchParams.has('host') || !/^\/borrowbase_sys01_f06_[a-z0-9_]+$/.test(url.pathname)) {
  throw new Error('F-06 checkout tests require a dedicated disposable local borrowbase_sys01_f06_* database.');
}
const db = new PrismaClient();
const origin = 'http://localhost:5173';
const password = 'f06-test-password-only';
const suffix = randomUUID();
const assets: string[] = [];
const users: string[] = [];
let borrowerId = '', custodianId = '', modelId = '';
const auth = createApp({ store: new PrismaAuthStore(db), origin,
  csrfSecret: 'f06-test-secret-at-least-thirty-two-bytes', secureCookies: false });
mountCustodianRoutes(auth, new PrismaCustodianStore(db));
const app = finishApp(auth.app);

beforeAll(async () => {
  const identity = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  expect(identity[0]!.name).toMatch(/^borrowbase_sys01_f06_/);
  const passwordHash = await hashPassword(password);
  for (const role of ['BORROWER', 'CUSTODIAN'] as const) {
    const user = await db.user.create({ data: { normalizedEmail: `${role.toLowerCase()}-${suffix}@example.test`,
      displayName: role, passwordHash, role } });
    users.push(user.id);
    if (role === 'BORROWER') borrowerId = user.id; else custodianId = user.id;
  }
  modelId = (await db.equipmentModel.create({ data: { name: `F06 ${suffix}`, category: 'F06' } })).id;
});
afterAll(async () => {
  try {
    await db.loan.deleteMany({ where: { assetId: { in: assets } } });
    await db.borrowRequest.deleteMany({ where: { assetId: { in: assets } } });
    await db.asset.deleteMany({ where: { id: { in: assets } } });
    await db.session.deleteMany({ where: { userId: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    if (modelId) await db.equipmentModel.delete({ where: { id: modelId } });
  } finally { await db.$disconnect(); }
});
async function fixture() {
  const asset = await db.asset.create({ data: { assetCode: `F06-${randomUUID()}`, equipmentModelId: modelId } });
  assets.push(asset.id);
  const pending = await db.borrowRequest.create({ data: { borrowerId, assetId: asset.id } });
  const agent = request.agent(app);
  const login = await agent.post('/api/v1/auth/login').set('Origin', origin)
    .send({ email: `custodian-${suffix}@example.test`, password });
  expect(login.status).toBe(200);
  return { asset, pending, agent, csrf: login.body.data.csrfToken as string };
}
function post(f: Awaited<ReturnType<typeof fixture>>, body: object) {
  return f.agent.post(`/api/v1/custodian/borrow-requests/${f.pending.id}/checkout`)
    .set('Origin', origin).set('X-CSRF-Token', f.csrf).send(body);
}

describe('F-06 checkout contract on PostgreSQL', () => {
  it('TEST-F06-01 persists and returns the same checkout instant plus exactly 168 hours', async () => {
    const f = await fixture();
    const response = await post(f, {});
    expect(response.status).toBe(201);
    const rows = await db.$queryRaw<{ checkedOutAt: Date; dueAt: Date | null; checkedOutById: string }[]>`
      SELECT "checkedOutAt", "dueAt", "checkedOutById" FROM "Loan" WHERE "borrowRequestId" = ${f.pending.id}`;
    expect(rows).toHaveLength(1);
    const saved = rows[0]!;
    expect(saved.checkedOutById).toBe(custodianId);
    expect(saved.dueAt).not.toBeNull();
    expect(saved.dueAt?.getTime()).toBe(saved.checkedOutAt.getTime() + 168 * 60 * 60 * 1000);
    expect(response.body.data.loan).toMatchObject({ checkedOutAt: saved.checkedOutAt.toISOString(),
      dueAt: saved.dueAt?.toISOString(), overdue: false });
    expect((await db.borrowRequest.findUniqueOrThrow({ where: { id: f.pending.id } })).fulfilledAt).toEqual(saved.checkedOutAt);
  });
  it.each([{ dueAt: '2030-01-01T00:00:00Z' }, { duration: 168 }, { renewal: true }, { renew: true }])(
    'TEST-F06-02 rejects forged checkout fields %j without mutation', async body => {
      const f = await fixture();
      const before = await db.borrowRequest.findUniqueOrThrow({ where: { id: f.pending.id } });
      const response = await post(f, body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_INPUT');
      expect(await db.borrowRequest.findUniqueOrThrow({ where: { id: f.pending.id } })).toEqual(before);
      expect(await db.loan.count({ where: { borrowRequestId: f.pending.id } })).toBe(0);
      expect(await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } })).toEqual(f.asset);
    });
});
