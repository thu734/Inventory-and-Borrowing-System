import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PrismaClient, type Prisma } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp, finishApp } from '../src/app.ts';
import { hashPassword } from '../src/modules/auth/credentials.ts';
import { PrismaAuthStore } from '../src/modules/auth/auth.store.ts';
import { mountCustodianRoutes } from '../src/modules/custodian/custodian.routes.ts';
import { PrismaCustodianStore } from '../src/modules/custodian/custodian.store.ts';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/unsafe');
if (process.env.SYS01_TEST_DATABASE !== 'true' || !['localhost', '127.0.0.1'].includes(url.hostname) || url.searchParams.has('host') || !/^\/borrowbase_sys01_f10_(?:[a-f0-9]{24}|ci)$/.test(url.pathname)) {
  throw new Error('F-10 requires its dedicated disposable local database');
}
const db = new PrismaClient();
const origin = 'http://localhost:5173', password = 'f10-synthetic-password', email = `f10-${randomUUID()}@example.test`;
const borrowerEmail = `f10-borrower-${randomUUID()}@example.test`, inactiveEmail = `f10-inactive-${randomUUID()}@example.test`;
const auth = createApp({ store: new PrismaAuthStore(db), origin, csrfSecret: 'f10-test-secret-at-least-thirty-two-bytes', secureCookies: false });
mountCustodianRoutes(auth, new PrismaCustodianStore(db));
const app = finishApp(auth.app);
beforeAll(async () => {
  const [identity] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  expect(identity!.name).toBe(url.pathname.slice(1));
  await db.user.create({ data: { normalizedEmail: email, displayName: 'F10 Custodian', role: 'CUSTODIAN', passwordHash: await hashPassword(password) } });
  await db.user.create({ data: { normalizedEmail: borrowerEmail, displayName: 'F10 Borrower', role: 'BORROWER', passwordHash: await hashPassword(password) } });
  await db.user.create({ data: { normalizedEmail: inactiveEmail, displayName: 'F10 Inactive', role: 'CUSTODIAN', passwordHash: await hashPassword(password), isActive: false } });
});
afterAll(async () => { await db.$disconnect(); });
describe('TEST-F10-01 report contract', () => {
  it('returns the empty persisted inventory report to an authenticated Custodian', async () => {
    const agent = request.agent(app);
    expect((await agent.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
    const response = await agent.get('/api/v1/custodian/reports/inventory');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { totalAssets: 0, byCategory: [], byServiceability: { SERVICEABLE: 0, MAINTENANCE: 0, RETIRED: 0 }, availableAssets: 0, activeLoans: 0, overdueLoans: 0 } });
  });
});
describe('TEST-F10-03 authorization and query validation', () => {
  it('denies anonymous, invalid and Borrower sessions and rejects queries for a Custodian', async () => {
    const endpoint = '/api/v1/custodian/reports/inventory';
    expect((await request(app).get(endpoint)).status).toBe(401);
    expect((await request(app).get(endpoint).set('Cookie', 'cpe_session=invalid')).status).toBe(401);
    const borrower = request.agent(app);
    expect((await borrower.post('/api/v1/auth/login').set('Origin', origin).send({ email: borrowerEmail, password })).status).toBe(200);
    expect((await borrower.get(endpoint)).status).toBe(403);
    const inactive = request.agent(app);
    expect((await inactive.post('/api/v1/auth/login').set('Origin', origin).send({ email: inactiveEmail, password })).status).toBe(401);
    expect((await inactive.get(endpoint)).status).toBe(401);
    const custodian = request.agent(app);
    expect((await custodian.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
    const before = await Promise.all([db.asset.count(), db.loan.count(), db.borrowRequest.count()]);
    const response = await custodian.get(`${endpoint}?unexpected=value`);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_INPUT');
    expect((await custodian.get(endpoint)).status).toBe(200);
    expect(await Promise.all([db.asset.count(), db.loan.count(), db.borrowRequest.count()])).toEqual(before);
    await db.user.update({ where: { normalizedEmail: email }, data: { isActive: false } });
    try { expect((await custodian.get(endpoint)).status).toBe(401); }
    finally { await db.user.update({ where: { normalizedEmail: email }, data: { isActive: true } }); }
  });
  it('sanitizes persistence failures', async () => {
    const broken = new PrismaCustodianStore(db);
    broken.inventoryReport = async () => { throw new Error('private-f10-database-detail'); };
    const localAuth = createApp({ store: new PrismaAuthStore(db), origin, csrfSecret: 'f10-test-secret-at-least-thirty-two-bytes', secureCookies: false });
    mountCustodianRoutes(localAuth, broken);
    const agent = request.agent(finishApp(localAuth.app));
    expect((await agent.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
    const response = await agent.get('/api/v1/custodian/reports/inventory');
    expect([500, 503]).toContain(response.status);
    expect(JSON.stringify(response.body)).not.toContain('private-f10-database-detail');
  });
});
describe('F-10 invalid-due-date simulation (query test double)', () => {
  for (const invalidActive of [true, false]) it(`handles simulated ${invalidActive ? 'active' : 'returned'} null due date without writes`, async () => {
    const seen: unknown[] = [];
    const synthetic = [{ returnedAt: invalidActive ? null : new Date('2020-01-09T00:00:00Z'), dueAt: null }];
    let inTransaction = false, isolation: string | undefined;
    const client = new PrismaClient().$extends({ query: { loan: { async count({ args, query }) {
      if (args.where?.dueAt === null) {
        expect(inTransaction).toBe(true);
        seen.push(args.where);
        return synthetic.filter(row => row.returnedAt === args.where?.returnedAt && row.dueAt === args.where?.dueAt).length;
      }
      return query(args);
    } } } });
    const instrumented = new Proxy(client, { get(target, key, receiver) {
      if (key === '$transaction') return async (work: (tx: Prisma.TransactionClient) => Promise<unknown>, options: { isolationLevel: Prisma.TransactionIsolationLevel }) => {
        isolation = options.isolationLevel;
        return (target as unknown as PrismaClient).$transaction(async tx => {
          inTransaction = true;
          try { return await work(tx); } finally { inTransaction = false; }
        }, options);
      };
      return Reflect.get(target, key, receiver);
    } });
    const localAuth = createApp({ store: new PrismaAuthStore(db), origin, csrfSecret: 'f10-test-secret-at-least-thirty-two-bytes', secureCookies: false });
    mountCustodianRoutes(localAuth, new PrismaCustodianStore(instrumented as unknown as PrismaClient));
    const agent = request.agent(finishApp(localAuth.app));
    try {
      expect((await agent.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
      const before = await Promise.all([db.asset.findMany(), db.borrowRequest.findMany(), db.loan.findMany()]);
      const response = await agent.get('/api/v1/custodian/reports/inventory');
      expect(isolation).toBe('RepeatableRead');
      expect(seen).toEqual([{ returnedAt: null, dueAt: null }]);
      expect(response.status).toBe(invalidActive ? 500 : 200);
      if (invalidActive) { expect(response.body.data).toBeUndefined(); expect(JSON.stringify(response.body)).not.toContain('dueAt'); }
      expect(await Promise.all([db.asset.findMany(), db.borrowRequest.findMany(), db.loan.findMany()])).toEqual(before);
    } finally { await client.$disconnect(); }
  });
});
describe('TEST-F10-01 and TEST-F10-02 persisted aggregates', () => {
  it('counts mixed serviceability and active/returned loans without multiplying assets', async () => {
    const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: borrowerEmail } });
    const custodian = await db.user.findUniqueOrThrow({ where: { normalizedEmail: email } });
    const first = await db.equipmentModel.create({ data: { name: 'F10 Alpha model', category: 'Alpha' } });
    const second = await db.equipmentModel.create({ data: { name: 'F10 Beta model', category: 'Beta' } });
    const available = await db.asset.create({ data: { equipmentModelId: first.id, assetCode: 'F10-AVAILABLE' } });
    const loaned = await db.asset.create({ data: { equipmentModelId: first.id, assetCode: 'F10-LOANED' } });
    await db.asset.create({ data: { equipmentModelId: second.id, assetCode: 'F10-MAINT', serviceability: 'MAINTENANCE' } });
    await db.asset.create({ data: { equipmentModelId: second.id, assetCode: 'F10-RETIRED', serviceability: 'RETIRED' } });
    for (const [assetId, returnedAt, dueAt] of [
      [available.id, new Date('2020-01-09T00:00:00Z'), new Date('2020-01-08T00:00:00Z')],
      [loaned.id, new Date('2020-01-09T00:00:00Z'), new Date('2020-01-08T00:00:00Z')],
      [loaned.id, null, new Date('2020-01-08T00:00:00Z')],
    ] as const) {
      const checkedOutAt = new Date('2020-01-01T00:00:00Z');
      const borrowing = await db.borrowRequest.create({ data: { assetId, borrowerId: borrower.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
      await db.loan.create({ data: { assetId, borrowerId: borrower.id, borrowRequestId: borrowing.id, checkedOutById: custodian.id, checkedOutAt, dueAt, returnedAt } });
    }
    const agent = request.agent(app);
    expect((await agent.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
    const result = await agent.get('/api/v1/custodian/reports/inventory');
    expect(result.status).toBe(200);
    expect(result.body).toEqual({ data: { totalAssets: 4, byCategory: [{ category: 'Alpha', count: 2 }, { category: 'Beta', count: 2 }], byServiceability: { SERVICEABLE: 2, MAINTENANCE: 1, RETIRED: 1 }, availableAssets: 1, activeLoans: 1, overdueLoans: 1 } });
  });
});
describe('TEST-F10-03 persisted domain state', () => {
  it('preserves every model, asset, request and loan field for accepted and rejected reports', async () => {
    const endpoint = '/api/v1/custodian/reports/inventory';
    const custodian = request.agent(app), borrower = request.agent(app);
    expect((await custodian.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
    expect((await borrower.post('/api/v1/auth/login').set('Origin', origin).send({ email: borrowerEmail, password })).status).toBe(200);
    const snapshot = () => Promise.all([
      db.equipmentModel.findMany({ orderBy: { id: 'asc' } }),
      db.asset.findMany({ orderBy: { id: 'asc' } }),
      db.borrowRequest.findMany({ orderBy: { id: 'asc' } }),
      db.loan.findMany({ orderBy: { id: 'asc' } }),
    ]);
    const before = await snapshot();
    expect(before.map(rows => rows.length)).toEqual([2, 4, 3, 3]);
    expect((await custodian.get(endpoint)).status).toBe(200);
    expect((await custodian.get(`${endpoint}?unexpected=value`)).status).toBe(400);
    expect((await borrower.get(endpoint)).status).toBe(403);
    expect((await request(app).get(endpoint)).status).toBe(401);
    expect(await snapshot()).toEqual(before);
  });
});
describe('TEST-F10-04 snapshot consistency', () => {
  it('keeps the original snapshot across a committed competing change', async () => {
    let release!: () => void, started!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const reached = new Promise<void>(resolve => { started = resolve; });
    const reader = new PrismaClient().$extends({ query: { equipmentModel: { async findMany({ args, query }) {
      const result = await query(args); started(); await gate; return result;
    } } } });
    const writer = new PrismaClient();
    const active = await writer.loan.findFirstOrThrow({ where: { returnedAt: null, asset: { assetCode: 'F10-LOANED' } } });
    const custodian = await writer.user.findUniqueOrThrow({ where: { normalizedEmail: email } });
    const isolatedAuth = createApp({ store: new PrismaAuthStore(db), origin, csrfSecret: 'f10-test-secret-at-least-thirty-two-bytes', secureCookies: false });
    mountCustodianRoutes(isolatedAuth, new PrismaCustodianStore(reader as unknown as PrismaClient));
    const agent = request.agent(finishApp(isolatedAuth.app));
    try {
      expect((await agent.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
      const pending = agent.get('/api/v1/custodian/reports/inventory').then(response => response);
      await Promise.race([reached, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Snapshot barrier timeout')), 5000))]);
      await new PrismaCustodianStore(writer).returnLoan(active.id, custodian.id);
      release();
      const response = await pending;
      expect(response.status).toBe(200);
      expect(response.body.data.byServiceability).toEqual({ SERVICEABLE: 2, MAINTENANCE: 1, RETIRED: 1 });
      expect(response.body.data.availableAssets).toBe(1);
      expect(response.body.data.totalAssets).toBe(4);
      expect(response.body.data.activeLoans).toBe(1);
      expect(response.body.data.overdueLoans).toBe(1);
    } finally { release(); await writer.loan.update({ where: { id: active.id }, data: { returnedAt: null, returnedById: null } }); await reader.$disconnect(); await writer.$disconnect(); }
  }, 15000);
});
describe('TEST-F10-06 local performance', () => {
  it('measures 100 authenticated responses against the specified persisted fixture', async () => {
    const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: borrowerEmail } });
    const custodian = await db.user.findUniqueOrThrow({ where: { normalizedEmail: email } });
    const model = await db.equipmentModel.create({ data: { name: 'F10 performance model', category: 'Gamma' } });
    const assetIds = Array.from({ length: 96 }, () => randomUUID());
    await db.asset.createMany({ data: assetIds.map((id, index) => ({ id, equipmentModelId: model.id, assetCode: `F10-PERF-${index}` })) });
    const checkedOutAt = new Date('2020-01-01T00:00:00Z');
    const requests = Array.from({ length: 497 }, (_, index) => ({ id: randomUUID(), assetId: assetIds[index < 19 ? index : index % 96]!, borrowerId: borrower.id, status: 'FULFILLED' as const, fulfilledAt: checkedOutAt }));
    await db.borrowRequest.createMany({ data: requests });
    await db.loan.createMany({ data: requests.map((item, index) => ({ borrowRequestId: item.id, assetId: item.assetId, borrowerId: borrower.id, checkedOutById: custodian.id, checkedOutAt, dueAt: new Date(index >= 9 && index < 19 ? '2099-01-08T00:00:00Z' : '2020-01-08T00:00:00Z'), returnedAt: index < 19 ? null : new Date('2020-01-09T00:00:00Z') })) });
    expect(await db.asset.count()).toBe(100);
    expect(await db.loan.count()).toBe(500);
    expect(await db.loan.count({ where: { returnedAt: null } })).toBe(20);
    expect(await db.loan.count({ where: { returnedAt: { not: null } } })).toBe(480);
    expect(await db.loan.count({ where: { returnedAt: null, dueAt: { lt: new Date() } } })).toBe(10);
    const activeAssetIds = await db.loan.findMany({ where: { returnedAt: null }, select: { assetId: true } });
    expect(new Set(activeAssetIds.map(loan => loan.assetId)).size).toBe(20);
    const readers = [request.agent(app), request.agent(app)];
    for (const reader of readers) expect((await reader.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
    const expected = { totalAssets: 100, byCategory: [{ category: 'Alpha', count: 2 }, { category: 'Beta', count: 2 }, { category: 'Gamma', count: 96 }], byServiceability: { SERVICEABLE: 98, MAINTENANCE: 1, RETIRED: 1 }, availableAssets: 78, activeLoans: 20, overdueLoans: 10 };
    const measure = async (index: number) => {
      const start = performance.now();
      const response = await readers[index % 2]!.get('/api/v1/custodian/reports/inventory');
      const elapsed = performance.now() - start;
      expect(response.status).toBe(200); expect(response.body.data).toEqual(expected);
      return elapsed;
    };
    for (let index = 0; index < 10; index += 2) await Promise.all([measure(index), measure(index + 1)]);
    const timings: number[] = [];
    for (let index = 0; index < 100; index += 2) timings.push(...await Promise.all([measure(index), measure(index + 1)]));
    const sorted = [...timings].sort((a, b) => a - b);
    mkdirSync('.playwright-private', { recursive: true });
    writeFileSync('.playwright-private/f10-performance.json', JSON.stringify({ timings, p95: sorted[94], samples: timings.length, failures: 0 }, null, 2));
    console.log(`F10_PERFORMANCE ${JSON.stringify({ timings, p95: sorted[94], samples: timings.length, failures: 0 })}`);
    expect(sorted[94]).toBeLessThanOrEqual(1000);
  }, 120000);
});
describe('TEST-F10-02 strict overdue boundary', () => {
  it('does not count a loan due at the captured time as overdue', async () => {
    const borrower = await db.user.findUniqueOrThrow({ where: { normalizedEmail: borrowerEmail } });
    const custodian = await db.user.findUniqueOrThrow({ where: { normalizedEmail: email } });
    const model = await db.equipmentModel.findFirstOrThrow({ where: { category: 'Gamma' } });
    const asset = await db.asset.create({ data: { equipmentModelId: model.id, assetCode: 'F10-EXACT-BOUNDARY' } });
    const checkedOutAt = new Date('2030-01-01T00:00:00Z');
    const dueAt = new Date('2030-01-08T00:00:00Z');
    const borrowing = await db.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: asset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
    await db.loan.create({ data: { borrowerId: borrower.id, assetId: asset.id, borrowRequestId: borrowing.id, checkedOutById: custodian.id, checkedOutAt, dueAt } });
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(dueAt);
      const atBoundary = await new PrismaCustodianStore(db).inventoryReport();
      vi.setSystemTime(new Date(dueAt.getTime() + 1));
      const afterBoundary = await new PrismaCustodianStore(db).inventoryReport();
      expect(afterBoundary.overdueLoans).toBe(atBoundary.overdueLoans + 1);
      expect(afterBoundary.activeLoans).toBe(atBoundary.activeLoans);
    } finally { vi.useRealTimers(); }
  });
});
describe('TEST-F10-01 PostgreSQL C collation', () => {
  it('orders exact mixed-case and non-ASCII category values by C collation', async () => {
    const values = ['zebra', 'Zebra', 'Éclair', 'Apple', 'apple', 'ไทย'];
    const ids: string[] = [];
    try {
      for (const [index, category] of values.entries()) {
        const model = await db.equipmentModel.create({ data: { name: `F10-C-${index}`, category } });
        ids.push(model.id);
        await db.asset.create({ data: { equipmentModelId: model.id, assetCode: `F10-C-${index}` } });
      }
      const oracle = await db.$queryRaw<{ category: string }[]>`SELECT DISTINCT category COLLATE "C" AS category FROM "EquipmentModel" WHERE id = ANY(${ids}::text[]) ORDER BY category COLLATE "C"`;
      const agent = request.agent(app);
      expect((await agent.post('/api/v1/auth/login').set('Origin', origin).send({ email, password })).status).toBe(200);
      const response = await agent.get('/api/v1/custodian/reports/inventory');
      expect(response.status).toBe(200);
      expect(response.body.data.byCategory.map((row: { category: string }) => row.category).filter((category: string) => values.includes(category))).toEqual(oracle.map(row => row.category));
    } finally { await db.asset.deleteMany({ where: { equipmentModelId: { in: ids } } }); await db.equipmentModel.deleteMany({ where: { id: { in: ids } } }); }
  });
});
