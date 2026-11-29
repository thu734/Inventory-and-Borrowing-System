import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, finishApp } from '../src/app.ts';
import { hashPassword } from '../src/modules/auth/credentials.ts';
import { PrismaAuthStore } from '../src/modules/auth/auth.store.ts';
import { mountBorrowingRoutes } from '../src/modules/borrowing/borrowing.routes.ts';
import { PrismaBorrowingStore } from '../src/modules/borrowing/borrowing.store.ts';
import { mountCustodianRoutes } from '../src/modules/custodian/custodian.routes.ts';
import { PrismaCustodianStore } from '../src/modules/custodian/custodian.store.ts';
import { deriveLoanStatus } from '../src/modules/custodian/custodian.rules.ts';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/unsafe');
if (process.env.SYS01_TEST_DATABASE !== 'true' || !['localhost', '127.0.0.1'].includes(url.hostname)
  || url.searchParams.has('host') || !/^\/borrowbase_sys01_f06_[a-z0-9_]+$/.test(url.pathname)) {
  throw new Error('F-06 loan tests require a dedicated disposable local borrowbase_sys01_f06_* database.');
}
const db = new PrismaClient();
const origin = 'http://localhost:5173', password = 'f06-loan-test-password', suffix = randomUUID();
const auth = createApp({ store: new PrismaAuthStore(db), origin,
  csrfSecret: 'f06-loan-test-secret-at-least-thirty-two-bytes', secureCookies: false });
mountBorrowingRoutes(auth, new PrismaBorrowingStore(db));
mountCustodianRoutes(auth, new PrismaCustodianStore(db));
const app = finishApp(auth.app);
const ids: Record<string, string> = {}, loans: Record<string, string> = {};
const assetIds: string[] = [], userIds: string[] = [];
let modelId = '';
const checkedOutAt = new Date('2020-01-01T00:00:00.000Z');
const past = new Date('2020-01-08T00:00:00.000Z');
const future = new Date('2099-01-08T00:00:00.000Z');
async function login(person: string) {
  const agent = request.agent(app);
  const result = await agent.post('/api/v1/auth/login').set('Origin', origin)
    .send({ email: `${person}-${suffix}@example.test`, password });
  expect(result.status).toBe(200);
  return agent;
}
beforeAll(async () => {
  const identity = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  expect(identity[0]!.name).toMatch(/^borrowbase_sys01_f06_/);
  const passwordHash = await hashPassword(password);
  for (const person of ['a', 'b', 'custodian', 'inactive']) {
    const user = await db.user.create({ data: { normalizedEmail: `${person}-${suffix}@example.test`, displayName: person,
      role: person === 'custodian' ? 'CUSTODIAN' : 'BORROWER', passwordHash } });
    ids[person] = user.id; userIds.push(user.id);
  }
  modelId = (await db.equipmentModel.create({ data: { name: `F06 ${suffix}`, category: 'F06' } })).id;
  for (const [name, owner, dueAt, returned] of [
    ['own', 'a', past, false], ['future', 'a', future, false], ['foreign', 'b', past, false],
    ['ownReturned', 'a', past, true], ['foreignReturned', 'b', past, true]
  ] as const) {
    const asset = await db.asset.create({ data: { assetCode: `F06-${randomUUID()}`, equipmentModelId: modelId } });
    assetIds.push(asset.id);
    const req = await db.borrowRequest.create({ data: { borrowerId: ids[owner]!, assetId: asset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
    const loan = await db.loan.create({ data: { borrowRequestId: req.id, borrowerId: ids[owner]!, assetId: asset.id,
      checkedOutById: ids.custodian!, checkedOutAt, dueAt, ...(returned ? { returnedAt: new Date('2020-01-09T00:00:00Z'), returnedById: ids.custodian! } : {}) } });
    loans[name] = loan.id;
  }
});

describe('TEST-F06-05 persisted returned-loan boundaries', () => {
  it.each([
    ['before', -1, false], ['at', 0, false], ['after', 1, true]
  ] as const)('derives lateness for a return %s the due instant and excludes it from active reads', async (_label, offset, returnedLate) => {
    const asset = await db.asset.create({ data: { assetCode: `F06-RETURN-${randomUUID()}`, equipmentModelId: modelId } });
    assetIds.push(asset.id);
    const req = await db.borrowRequest.create({ data: { borrowerId: ids.a!, assetId: asset.id,
      status: 'FULFILLED', fulfilledAt: checkedOutAt } });
    const returnedAt = new Date(past.getTime() + offset);
    const created = await db.loan.create({ data: { borrowRequestId: req.id, borrowerId: ids.a!, assetId: asset.id,
      checkedOutById: ids.custodian!, checkedOutAt, dueAt: past, returnedAt, returnedById: ids.custodian! } });
    const saved = await db.loan.findUniqueOrThrow({ where: { id: created.id } });
    expect(saved.dueAt).toEqual(past);
    expect(saved.returnedAt).toEqual(returnedAt);
    expect(deriveLoanStatus(saved.dueAt!, saved.returnedAt, new Date('2030-01-01T00:00:00Z')))
      .toEqual({ overdue: false, returnedLate });
    const borrower = await login('a'), custodian = await login('custodian');
    const own = await borrower.get('/api/v1/me/loans');
    const all = await custodian.get('/api/v1/custodian/loans');
    expect(own.status).toBe(200); expect(all.status).toBe(200);
    expect(own.body.data.items.map((item: {id: string}) => item.id)).not.toContain(created.id);
    expect(all.body.data.items.map((item: {id: string}) => item.id)).not.toContain(created.id);
    const detail = await borrower.get(`/api/v1/me/loans/${created.id}`);
    expect(detail.status).toBe(404); expect(detail.body.error.code).toBe('NOT_FOUND');
  });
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
describe('TEST-F06-08 active loan read-access matrix', () => {
  it('projects own active loans and conceals foreign, returned and missing details', async () => {
    const a = await login('a'); const list = await a.get('/api/v1/me/loans');
    expect(list.status).toBe(200);
    expect(list.body.data.items.map((l: { id: string }) => l.id).sort()).toEqual([loans.own, loans.future].sort());
    expect(list.body.data.items).toContainEqual(expect.objectContaining({ id: loans.own, checkedOutAt: checkedOutAt.toISOString(), dueAt: past.toISOString(), overdue: true }));
    expect(list.body.data.items).toContainEqual(expect.objectContaining({ id: loans.future, dueAt: future.toISOString(), overdue: false }));
    const detail = await a.get(`/api/v1/me/loans/${loans.own}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({ id: loans.own, checkedOutAt: checkedOutAt.toISOString(), dueAt: past.toISOString(), overdue: true });
    const failures = await Promise.all([loans.foreign, loans.ownReturned, loans.foreignReturned, randomUUID()].map(id => a.get(`/api/v1/me/loans/${id}`)));
    for (const result of failures) {
      expect(result.status).toBe(404);
      expect(result.body.error).toMatchObject({ code: 'NOT_FOUND', message: failures[0]!.body.error.message, requestId: expect.any(String) });
      expect(Object.keys(result.body.error).sort()).toEqual(['code', 'message', 'requestId']);
    }
    const b = await login('b'); const other = await b.get('/api/v1/me/loans');
    expect(other.status).toBe(200); expect(other.body.data.items.map((l: {id: string}) => l.id)).toEqual([loans.foreign]);
  });
  it('custodian sees all active loans only; wrong roles and anonymous/inactive sessions are denied', async () => {
    const custodian = await login('custodian'), borrower = await login('a'), inactive = await login('inactive');
    const list = await custodian.get('/api/v1/custodian/loans');
    expect(list.status).toBe(200);
    expect(list.body.data.items.map((l: { id: string }) => l.id).sort()).toEqual([loans.own, loans.future, loans.foreign].sort());
    expect(list.body.data.items).toContainEqual(expect.objectContaining({ id: loans.foreign, checkedOutAt: checkedOutAt.toISOString(), dueAt: past.toISOString(), overdue: true }));
    const paths = ['/api/v1/me/loans', `/api/v1/me/loans/${loans.own}`, '/api/v1/custodian/loans'];
    const empty = await inactive.get(paths[0]!);
    expect(empty.status).toBe(200); expect(empty.body.data).toEqual({ items: [] });
    const forbidden = [await borrower.get(paths[2]!), ...await Promise.all(paths.slice(0, 2).map(path => custodian.get(path)))];
    for (const result of forbidden) { expect(result.status).toBe(403); expect(result.body.error.code).toBe('FORBIDDEN'); expect(result.body.data).toBeUndefined(); }
    await db.user.update({ where: { id: ids.inactive! }, data: { isActive: false } });
    for (const path of paths) {
      for (const result of [await request(app).get(path), await request(app).get(path).set('Cookie', 'cpe_session=invalid'), await inactive.get(path)]) {
        expect(result.status).toBe(401); expect(result.body.error.code).toBe('UNAUTHENTICATED'); expect(result.body.data).toBeUndefined();
      }
    }
  });
});

describe('F09-01 Borrower completed Loan history', () => {
  it('moves an actual returned Loan from the owner active list to owner history without disclosing it to another Borrower', async () => {
    const a = await login('a'), b = await login('b'), custodian = await login('custodian');
    const csrf = (await custodian.get('/api/v1/auth/me')).body.data.csrfToken;
    const before = await a.get('/api/v1/me/loans');
    expect(before.body.data.items.map((x: { id: string }) => x.id)).toContain(loans.own);
    const result = await custodian.post(`/api/v1/custodian/loans/${loans.own}/return`).set('Origin', origin).set('X-CSRF-Token', csrf).send({});
    expect(result.status).toBe(200);
    const active = await a.get('/api/v1/me/loans');
    expect(active.status).toBe(200);
    expect(active.body.data.items.map((x: { id: string }) => x.id)).not.toContain(loans.own);
    expect(active.body.data.items.map((x: { id: string }) => x.id)).toContain(loans.future);
    const saved = await db.loan.findUniqueOrThrow({ where: { id: loans.own! }, include: { asset: { include: { equipmentModel: true } } } });
    const history = await a.get('/api/v1/me/loan-history');
    expect(history.status).toBe(200);
    expect(history.body.data.items).toContainEqual({ id: saved.id, borrowRequestId: saved.borrowRequestId,
      asset: { id: saved.asset.id, assetCode: saved.asset.assetCode, modelName: saved.asset.equipmentModel.name, category: saved.asset.equipmentModel.category },
      checkedOutAt: saved.checkedOutAt.toISOString(), dueAt: saved.dueAt!.toISOString(), returnedAt: saved.returnedAt!.toISOString(), returnedLate: true,
      checkedOutBy: { id: ids.custodian, displayName: 'custodian' }, returnedBy: { id: ids.custodian, displayName: 'custodian' } });
    expect(history.body.data.items.map((x: { id: string }) => x.id)).not.toContain(loans.future);
    expect(history.body.data.items.map((x: { id: string }) => x.id)).not.toContain(loans.foreignReturned);
    const foreign = await b.get('/api/v1/me/loan-history');
    expect(foreign.status).toBe(200);
    expect(foreign.body.data.items.map((x: { id: string }) => x.id)).toEqual([loans.foreignReturned]);
    expect(JSON.stringify(foreign.body)).not.toContain(saved.id);
    expect(Object.keys(foreign.body.data)).toEqual(['items']);
    const department = await custodian.get('/api/v1/custodian/loan-history');
    expect(department.status).toBe(200);
    const matching = department.body.data.items.filter((x: { id: string }) => x.id === saved.id);
    expect(matching).toHaveLength(1);
    expect(matching[0]).toMatchObject({ id: saved.id, borrowRequestId: saved.borrowRequestId,
      borrower: { id: ids.a, displayName: 'a' }, returnedAt: saved.returnedAt!.toISOString(),
      returnedBy: { id: ids.custodian, displayName: 'custodian' } });
    expect(history.body.data.items.filter((x: { id: string }) => x.id === saved.id)).toHaveLength(1);
    const repeat = await custodian.post(`/api/v1/custodian/loans/${saved.id}/return`).set('Origin', origin).set('X-CSRF-Token', csrf).send({});
    expect(repeat.status).toBe(409); expect(repeat.body.error.code).toBe('LOAN_ALREADY_RETURNED');
    const freshClient = new PrismaClient();
    try {
      const persisted = await freshClient.loan.findUniqueOrThrow({ where: { id: saved.id } });
      expect(persisted).toMatchObject({ id: saved.id, borrowRequestId: saved.borrowRequestId, assetId: saved.assetId,
        borrowerId: ids.a, checkedOutById: ids.custodian, checkedOutAt: saved.checkedOutAt, dueAt: saved.dueAt,
        returnedAt: saved.returnedAt, returnedById: ids.custodian });
      expect(await freshClient.loan.count({ where: { borrowRequestId: saved.borrowRequestId } })).toBe(1);
    } finally { await freshClient.$disconnect(); }
  });
  it('enforces authenticated active Borrower role and rejects query parameters', async () => {
    const a = await login('a'), custodian = await login('custodian');
    await db.user.update({ where: { id: ids.inactive! }, data: { isActive: true } });
    const inactive = await login('inactive');
    await db.user.update({ where: { id: ids.inactive! }, data: { isActive: false } });
    for (const response of [await request(app).get('/api/v1/me/loan-history'), await inactive.get('/api/v1/me/loan-history')]) {
      expect(response.status).toBe(401); expect(response.body.error.code).toBe('UNAUTHENTICATED');
    }
    expect((await custodian.get('/api/v1/me/loan-history')).status).toBe(403);
    const invalid = await a.get('/api/v1/me/loan-history?owner=other');
    expect(invalid.status).toBe(400); expect(invalid.body.error.code).toBe('INVALID_INPUT');
  });
  it('orders by return time and id descending and uses the strict late boundary', async () => {
    const time = new Date('2021-01-08T00:00:00Z');
    const added: string[] = [];
    for (const offset of [0, 1]) {
      const asset = await db.asset.create({ data: { assetCode: `F09-${randomUUID()}`, equipmentModelId: modelId } }); assetIds.push(asset.id);
      const req = await db.borrowRequest.create({ data: { borrowerId: ids.a!, assetId: asset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
      const row = await db.loan.create({ data: { borrowRequestId: req.id, borrowerId: ids.a!, assetId: asset.id, checkedOutById: ids.custodian!, checkedOutAt,
        dueAt: new Date(time.getTime() - offset), returnedAt: time, returnedById: ids.custodian! } }); added.push(row.id);
    }
    const history = await (await login('a')).get('/api/v1/me/loan-history');
    expect(history.status).toBe(200);
    const items = history.body.data.items as { id: string; returnedAt: string; returnedLate: boolean }[];
    const selected = items.filter(x => added.includes(x.id));
    expect(selected.map(x => x.id)).toEqual([...added].sort().reverse());
    expect(selected.find(x => x.id === added[0])?.returnedLate).toBe(false);
    expect(selected.find(x => x.id === added[1])?.returnedLate).toBe(true);
    expect(items.map(x => x.returnedAt)).toEqual([...items.map(x => x.returnedAt)].sort().reverse());
  });
  it('includes historical and current returns in owner history without exposing foreign Loans', async () => {
    const before = await db.loan.findUniqueOrThrow({ where: { id: loans.ownReturned! } });
    await db.loan.update({ where: { id: before.id }, data: { returnedById: null } });
    try {
      const a = await login('a'), b = await login('b');
      const response = await a.get('/api/v1/me/loan-history');
      expect(response.status).toBe(200);
      expect(response.body.data.items).toContainEqual(expect.objectContaining({
        id: before.id, returnedBy: null, returnedAt: before.returnedAt!.toISOString(),
        dueAt: before.dueAt!.toISOString(), returnedLate: true,
        checkedOutBy: { id: ids.custodian, displayName: 'custodian' }
      }));
      expect(response.body.data.items).toContainEqual(expect.objectContaining({
        id: loans.own, returnedBy: { id: ids.custodian, displayName: 'custodian' }
      }));
      expect(response.body.data.items.map((item: { id: string }) => item.id)).not.toContain(loans.foreignReturned);
      expect(response.body.data.items.map((item: { id: string }) => item.id)).not.toContain(loans.future);
      const foreign = await b.get('/api/v1/me/loan-history');
      expect(foreign.status).toBe(200);
      expect(foreign.body.data.items.map((item: { id: string }) => item.id)).not.toContain(before.id);
      const active = await a.get('/api/v1/me/loans');
      expect(active.status).toBe(200);
      expect(active.body.data.items.map((item: { id: string }) => item.id)).not.toContain(before.id);
      expect(await db.loan.findUniqueOrThrow({ where: { id: before.id } })).toEqual({ ...before, returnedById: null });
    } finally {
      await db.loan.update({ where: { id: before.id }, data: { returnedById: before.returnedById } });
    }
  });
});

describe('F09-02 Custodian completed Loan history', () => {
  it('lists both Borrowers’ returned Loans with the exact department projection and excludes active and cancelled records', async () => {
    const asset = await db.asset.create({ data: { assetCode: `F09-CANCEL-${randomUUID()}`, equipmentModelId: modelId } });
    assetIds.push(asset.id);
    const cancelled = await db.borrowRequest.create({ data: { borrowerId: ids.a!, assetId: asset.id, status: 'CANCELLED', cancelledAt: new Date() } });
    const custodian = await login('custodian');
    const response = await custodian.get('/api/v1/custodian/loan-history');
    expect(response.status).toBe(200);
    expect(Object.keys(response.body.data)).toEqual(['items']);
    const items = response.body.data.items as { id: string; borrowRequestId: string }[];
    expect(items.map(x => x.id)).toEqual(expect.arrayContaining([loans.ownReturned, loans.foreignReturned]));
    expect(items.map(x => x.id)).not.toContain(loans.future);
    expect(items.map(x => x.id)).not.toContain(loans.foreign);
    expect(items.map(x => x.borrowRequestId)).not.toContain(cancelled.id);
    const saved = await db.loan.findUniqueOrThrow({ where: { id: loans.foreignReturned! }, include: { asset: { include: { equipmentModel: true } } } });
    expect(items).toContainEqual({ id: saved.id, borrowRequestId: saved.borrowRequestId,
      asset: { id: saved.asset.id, assetCode: saved.asset.assetCode, modelName: saved.asset.equipmentModel.name, category: saved.asset.equipmentModel.category },
      borrower: { id: ids.b, displayName: 'b' }, checkedOutBy: { id: ids.custodian, displayName: 'custodian' }, returnedBy: { id: ids.custodian, displayName: 'custodian' },
      checkedOutAt: saved.checkedOutAt.toISOString(), dueAt: saved.dueAt!.toISOString(), returnedAt: saved.returnedAt!.toISOString(), returnedLate: true });
  });
  it('requires an active Custodian and rejects queries without leaking details', async () => {
    const custodian = await login('custodian'), borrower = await login('a');
    const hash = await hashPassword(password);
    const user = await db.user.create({ data: { normalizedEmail: `inactive-c-${suffix}@example.test`, displayName: 'inactive-c', role: 'CUSTODIAN', passwordHash: hash } });
    userIds.push(user.id);
    const inactive = await login('inactive-c');
    await db.user.update({ where: { id: user.id }, data: { isActive: false } });
    for (const result of [await request(app).get('/api/v1/custodian/loan-history'), await inactive.get('/api/v1/custodian/loan-history')]) {
      expect(result.status).toBe(401); expect(result.body.error.code).toBe('UNAUTHENTICATED'); expect(result.body.data).toBeUndefined();
    }
    const denied = await borrower.get('/api/v1/custodian/loan-history');
    expect(denied.status).toBe(403); expect(denied.body.error.code).toBe('FORBIDDEN'); expect(denied.body.data).toBeUndefined();
    const invalid = await custodian.get('/api/v1/custodian/loan-history?borrower=x');
    expect(invalid.status).toBe(400); expect(invalid.body.error.code).toBe('INVALID_INPUT'); expect(invalid.body.data).toBeUndefined();
  });
  it('orders equal return instants by descending id and uses the strict late boundary', async () => {
    const time = new Date('2022-01-08T00:00:00Z'), added: string[] = [];
    for (const offset of [0, 1]) {
      const asset = await db.asset.create({ data: { assetCode: `F09-C-${randomUUID()}`, equipmentModelId: modelId } }); assetIds.push(asset.id);
      const req = await db.borrowRequest.create({ data: { borrowerId: ids.b!, assetId: asset.id, status: 'FULFILLED', fulfilledAt: checkedOutAt } });
      const row = await db.loan.create({ data: { borrowRequestId: req.id, borrowerId: ids.b!, assetId: asset.id, checkedOutById: ids.custodian!, checkedOutAt,
        dueAt: new Date(time.getTime() - offset), returnedAt: time, returnedById: ids.custodian! } }); added.push(row.id);
    }
    const response = await (await login('custodian')).get('/api/v1/custodian/loan-history');
    expect(response.status).toBe(200);
    const items = response.body.data.items as { id: string; returnedAt: string; returnedLate: boolean }[];
    const selected = items.filter(x => added.includes(x.id));
    expect(selected.map(x => x.id)).toEqual([...added].sort().reverse());
    expect(selected.find(x => x.id === added[0])?.returnedLate).toBe(false);
    expect(selected.find(x => x.id === added[1])?.returnedLate).toBe(true);
    expect(items.map(x => x.returnedAt)).toEqual([...items.map(x => x.returnedAt)].sort().reverse());
  });
  it('includes historical and current returns in the authorized department collection', async () => {
    const before = await db.loan.findUniqueOrThrow({ where: { id: loans.foreignReturned! } });
    await db.loan.update({ where: { id: before.id }, data: { returnedById: null } });
    try {
      const response = await (await login('custodian')).get('/api/v1/custodian/loan-history');
      expect(response.status).toBe(200);
      expect(response.body.data.items).toContainEqual(expect.objectContaining({
        id: before.id, returnedBy: null, borrower: { id: ids.b, displayName: 'b' },
        returnedAt: before.returnedAt!.toISOString(), dueAt: before.dueAt!.toISOString(), returnedLate: true
      }));
      expect(response.body.data.items).toContainEqual(expect.objectContaining({
        id: loans.ownReturned, returnedBy: { id: ids.custodian, displayName: 'custodian' },
        borrower: { id: ids.a, displayName: 'a' }
      }));
      expect(response.body.data.items.map((item: { id: string }) => item.id)).not.toContain(loans.foreign);
      const denied = await (await login('a')).get('/api/v1/custodian/loan-history');
      expect(denied.status).toBe(403); expect(denied.body.data).toBeUndefined();
      const active = await (await login('custodian')).get('/api/v1/custodian/loans');
      expect(active.status).toBe(200);
      expect(active.body.data.items.map((item: { id: string }) => item.id)).not.toContain(before.id);
      expect(await db.loan.findUniqueOrThrow({ where: { id: before.id } })).toEqual({ ...before, returnedById: null });
    } finally {
      await db.loan.update({ where: { id: before.id }, data: { returnedById: before.returnedById } });
    }
  });
});
