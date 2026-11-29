import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { beforeAll, beforeEach, afterAll, describe, it, expect } from 'vitest';
import { createApp, finishApp } from '../src/app.ts';
import { PrismaAuthStore } from '../src/modules/auth/auth.store.ts';
import { hashPassword } from '../src/modules/auth/credentials.ts';
import { mountCatalogRoutes } from '../src/modules/catalog/catalog.routes.ts';
import { PrismaCatalogStore } from '../src/modules/catalog/prisma-catalog.store.ts';
import { mountBorrowingRoutes } from '../src/modules/borrowing/borrowing.routes.ts';
import { PrismaBorrowingStore } from '../src/modules/borrowing/borrowing.store.ts';
import { mountCustodianRoutes } from '../src/modules/custodian/custodian.routes.ts';
import { PrismaCustodianStore } from '../src/modules/custodian/custodian.store.ts';
const url = new URL(process.env.DATABASE_URL ?? 'postgresql://localhost/unsafe');
if (
  process.env.SYS01_TEST_DATABASE !== 'true' ||
  !['127.0.0.1', 'localhost'].includes(url.hostname) ||
  url.searchParams.has('host') ||
  !/^\/borrowbase_sys01_f07_/.test(url.pathname)
)
  throw new Error('Use a dedicated disposable F07 loopback database');
const db = new PrismaClient(),
  origin = 'http://localhost:5173',
  password = 'synthetic-f07-test-only';
const auth = createApp({
  store: new PrismaAuthStore(db),
  origin,
  csrfSecret: 'synthetic-f07-secret-with-thirty-two-bytes',
  secureCookies: false
});
mountCatalogRoutes(auth, new PrismaCatalogStore(db));
mountBorrowingRoutes(auth, new PrismaBorrowingStore(db));
mountCustodianRoutes(auth, new PrismaCustodianStore(db));
let app: ReturnType<typeof finishApp>,
  c: request.Agent,
  b: request.Agent,
  csrf = '',
  bcsrf = '',
  borrower = '',
  custodian = '';
beforeAll(async () => {
  const [identity] = await db.$queryRaw<{ db: string; user: string; host: string }[]>`
    SELECT current_database() AS db, current_user AS "user", host(inet_server_addr()) AS host
  `;
  expect(identity!.db).toMatch(/^borrowbase_sys01_f07_/);
  if (url.username) expect(identity!.user).toBe(url.username);
  expect(['borrowbase_ci', 'f07_test', 'postgres'].includes(identity!.user)).toBe(true);
  expect(identity!.host).toMatch(/^(?:127\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/);
  // Missing production modules leave the baseline app intact, producing meaningful HTTP RED failures.
  const path = new URL('../src/modules/inventory/inventory.routes.ts', import.meta.url);
  if (existsSync(path)) {
    const routes = await import(/* @vite-ignore */ path.href);
    const storePath = new URL('../src/modules/inventory/inventory.store.ts', import.meta.url).href;
    const stores = await import(/* @vite-ignore */ storePath);
    routes.mountInventoryRoutes(auth, new stores.PrismaInventoryStore(db));
  }
  app = finishApp(auth.app);
  const hash = await hashPassword(password);
  borrower = (
    await db.user.create({
      data: {
        normalizedEmail: 'f07-b@example.test',
        displayName: 'Borrower',
        passwordHash: hash,
        role: 'BORROWER'
      }
    })
  ).id;
  custodian = (
    await db.user.create({
      data: {
        normalizedEmail: 'f07-c@example.test',
        displayName: 'Custodian',
        passwordHash: hash,
        role: 'CUSTODIAN'
      }
    })
  ).id;
  c = request.agent(app);
  b = request.agent(app);
  for (const [agent, email] of [
    [c, 'f07-c@example.test'],
    [b, 'f07-b@example.test']
  ] as const) {
    const r = await agent
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .send({ email, password });
    expect(r.status).toBe(200);
    if (agent === c) csrf = r.body.data.csrfToken;
    else bcsrf = r.body.data.csrfToken;
  }
});
async function clear() {
  await db.loan.deleteMany();
  await db.borrowRequest.deleteMany();
  await db.asset.deleteMany();
  await db.equipmentModel.deleteMany();
}
beforeEach(clear);
afterAll(async () => {
  try {
    await clear();
    await db.session.deleteMany();
    await db.user.deleteMany();
  } finally {
    await db.$disconnect();
  }
});
const models = '/api/v1/equipment-models',
  assets = '/api/v1/assets';
function write(
  path: string,
  body: object,
  method: 'post' | 'patch' = 'post',
  agent = c,
  token = csrf
) {
  return agent[method](path).set('Origin', origin).set('X-CSRF-Token', token).send(body);
}
async function fixture() {
  const model = await db.equipmentModel.create({
    data: { name: 'Camera', category: 'Media', description: 'Original' }
  });
  const other = await db.equipmentModel.create({
    data: { name: 'Tripod', category: 'Media' }
  });
  const asset = await db.asset.create({
    data: { equipmentModelId: model.id, assetCode: 'F07-' + randomUUID() }
  });
  return { model, other, asset };
}
async function pending(assetId: string) {
  return db.borrowRequest.create({ data: { assetId, borrowerId: borrower } });
}
async function checkout(id: string) {
  return write(`/api/v1/custodian/borrow-requests/${id}/checkout`, {});
}
async function state() {
  return {
    models: await db.equipmentModel.findMany({ orderBy: { id: 'asc' } }),
    assets: await db.asset.findMany({ orderBy: { id: 'asc' } }),
    requests: await db.borrowRequest.findMany({ orderBy: { id: 'asc' } }),
    loans: await db.loan.findMany({ orderBy: { id: 'asc' } })
  };
}
function error(r: request.Response, status: number, code: string) {
  expect(r.status).toBe(status);
  expect(r.body.error.code).toBe(code);
  expect(r.body.data).toBeUndefined();
}
describe('F-07 actual PostgreSQL/API contract', () => {
  it('TEST-F08-06: the same filtered catalog follows checkout, return and serviceability without changing history', async () => {
    const f = await fixture();
    const query = { q: f.asset.assetCode, category: 'Media', available: 'true' };
    const read = async (present: boolean) => {
      const result = await b.get(assets).query(query);
      expect(result.status).toBe(200);
      expect(result.body.data.items.map((item: { id: string }) => item.id)).toEqual(present ? [f.asset.id] : []);
      const detail = await b.get(`${assets}/${f.asset.id}`);
      expect(detail.status).toBe(200);
      expect(detail.body.data.available).toBe(present);
    };
    await read(true);
    const created = await b.post('/api/v1/borrow-requests').set('Origin', origin).set('X-CSRF-Token', bcsrf).send({ assetId: f.asset.id });
    expect(created.status).toBe(201);
    const checked = await checkout(created.body.data.id);
    expect(checked.status).toBe(201);
    await read(false);
    const returned = await write(`/api/v1/custodian/loans/${checked.body.data.loan.id}/return`, {});
    expect(returned.status).toBe(200);
    await read(true);
    const before = await state();
    expect((await write(`${assets}/${f.asset.id}`, { serviceability: 'MAINTENANCE' }, 'patch')).status).toBe(200);
    await read(false);
    const after = await state();
    expect(after.requests).toEqual(before.requests);
    expect(after.loans).toEqual(before.loans);
    expect(after.loans[0]).toMatchObject({ id: checked.body.data.loan.id, returnedAt: expect.any(Date), returnedById: custodian });
  });
  it('CONTROL: existing Borrower catalog and Custodian checkout work', async () => {
    const f = await fixture();
    expect((await b.get(assets)).status).toBe(200);
    expect((await checkout((await pending(f.asset.id)).id)).status).toBe(201);
  });
  it('TEST-F07-01/02: exact Model DTO, ordered list, partial edits and references', async () => {
    expect((await c.get(models)).body.data).toEqual({ items: [] });
    const r = await write(models, { name: ' Camera ', category: ' Media ' });
    expect(r.status).toBe(201);
    expect(r.body.data).toEqual({
      id: expect.any(String),
      name: 'Camera',
      category: 'Media',
      description: null
    });
    const id = r.body.data.id;
    const asset = await db.asset.create({
      data: { equipmentModelId: id, assetCode: 'Keep' }
    });
    for (const body of [{ description: ' Lens ' }, { category: 'Video' }, { name: 'Cam' }])
      expect((await write(`${models}/${id}`, body, 'patch')).status).toBe(200);
    expect((await c.get(models)).body.data.items).toEqual([
      { id, name: 'Cam', category: 'Video', description: 'Lens' }
    ]);
    expect((await db.asset.findUniqueOrThrow({ where: { id: asset.id } })).equipmentModelId).toBe(
      id
    );
    await write(models, { name: 'A', category: 'Z' });
    await write(models, { name: 'A', category: 'A' });
    expect(
      (await c.get(models)).body.data.items.map((m: { name: string; category: string }) => [
        m.name,
        m.category
      ])
    ).toEqual([
      ['A', 'A'],
      ['A', 'Z'],
      ['Cam', 'Video']
    ]);
    error(await c.get(models + '?q=x'), 400, 'INVALID_INPUT');
  });
  it('TEST-F07-02: duplicate final Model identity rejects atomically; case is retained', async () => {
    const f = await fixture();
    const before = await state();
    error(
      await write(`${models}/${f.other.id}`, { name: f.model.name }, 'patch'),
      409,
      'DUPLICATE_EQUIPMENT_MODEL'
    );
    expect(await state()).toEqual(before);
    expect((await write(models, { name: 'camera', category: 'Media' })).status).toBe(201);
  });
  it('TEST-F07-03/05/15: Asset defaults, trim, reassignment and exact catalog DTO', async () => {
    const f = await fixture();
    const r = await write(assets, {
      equipmentModelId: f.model.id,
      assetCode: ' NEW '
    });
    expect(r.status).toBe(201);
    expect(r.body.data).toEqual({
      id: expect.any(String),
      assetCode: 'NEW',
      modelName: 'Camera',
      category: 'Media',
      serviceability: 'SERVICEABLE',
      available: true
    });
    const id = r.body.data.id;
    const patched = await write(
      `${assets}/${id}`,
      { equipmentModelId: f.other.id, serviceability: 'MAINTENANCE' },
      'patch'
    );
    expect(patched.status).toBe(200);
    expect(patched.body.data).toEqual({
      ...r.body.data,
      modelName: 'Tripod',
      serviceability: 'MAINTENANCE',
      available: false
    });
    expect((await b.get(`${assets}/${id}`)).body.data).toEqual(patched.body.data);
    expect((await db.asset.findUniqueOrThrow({ where: { id } })).assetCode).toBe('NEW');
  });
  it.each([
    {},
    { name: 'x' },
    { name: ' ', category: 'a' },
    { name: null, category: 'a' },
    { name: 'x', category: 'a', description: '' },
    { name: 'x', category: 'a', description: null },
    { name: 'x', category: 'a', extra: true },
    { name: 'x'.repeat(121), category: 'a' },
    { name: 'x', category: 'a'.repeat(81) },
    { name: 'x', category: 'a', description: 'x'.repeat(1001) }
  ])('TEST-F07-04: invalid Model POST %j', async (body) => {
    const before = await state();
    error(await write(models, body), 400, 'INVALID_INPUT');
    expect(await state()).toEqual(before);
  });
  it('TEST-F07-04: UTF-16 exact bounds, trimming and legacy long records', async () => {
    const r = await write(models, {
      name: ' ' + '😀'.repeat(60) + ' ',
      category: 'c'.repeat(80),
      description: 'd'.repeat(1000)
    });
    expect(r.status).toBe(201);
    expect(
      (
        await write(assets, {
          equipmentModelId: r.body.data.id,
          assetCode: 'a'.repeat(128)
        })
      ).status
    ).toBe(201);
    const before = await state();
    error(
      await write(assets, {
        equipmentModelId: r.body.data.id,
        assetCode: 'a'.repeat(129)
      }),
      400,
      'INVALID_INPUT'
    );
    expect(await state()).toEqual(before);
    await db.equipmentModel.update({
      where: { id: r.body.data.id },
      data: { name: 'L'.repeat(200) }
    });
    expect((await c.get(models)).body.data.items[0].name).toHaveLength(200);
    expect((await write(`${models}/${r.body.data.id}`, { category: 'New' }, 'patch')).status).toBe(
      200
    );
  });
  it('TEST-F07-04/05: strict PATCHes, UUID/reference checks and media limits', async () => {
    const f = await fixture();
    const before = await state();
    for (const body of [
      {},
      { assetCode: 'change' },
      { available: true },
      { serviceability: 'BROKEN' },
      { equipmentModelId: 'bad' },
      { serviceability: null }
    ])
      error(await write(`${assets}/${f.asset.id}`, body, 'patch'), 400, 'INVALID_INPUT');
    for (const body of [
      {},
      { description: null },
      { description: '' },
      { name: ' ' },
      { assetCode: 'x' }
    ])
      error(await write(`${models}/${f.model.id}`, body, 'patch'), 400, 'INVALID_INPUT');
    for (const path of [`${assets}/bad`, `${models}/bad`])
      error(await write(path, { serviceability: 'RETIRED' }, 'patch'), 400, 'INVALID_INPUT');
    error(
      await write(assets, {
        equipmentModelId: randomUUID(),
        assetCode: 'missing'
      }),
      404,
      'NOT_FOUND'
    );
    error(
      await write(`${assets}/${f.asset.id}`, { equipmentModelId: randomUUID() }, 'patch'),
      404,
      'NOT_FOUND'
    );
    error(
      await write(`${assets}/${randomUUID()}`, { serviceability: 'RETIRED' }, 'patch'),
      404,
      'NOT_FOUND'
    );
    error(await write(`${models}/${randomUUID()}`, { name: 'x' }, 'patch'), 404, 'NOT_FOUND');
    expect(
      (
        await c
          .post(models)
          .set('Origin', origin)
          .set('X-CSRF-Token', csrf)
          .set('Content-Type', 'application/json')
          .send('{')
      ).status
    ).toBe(400);
    expect(
      (
        await write(models, {
          name: 'x',
          category: 'x',
          description: 'x'.repeat(17000)
        })
      ).status
    ).toBe(413);
    expect(
      (await c.post(models).set('Origin', origin).set('X-CSRF-Token', csrf).type('text').send('x'))
        .status
    ).toBe(415);
    expect(await state()).toEqual(before);
  });
  it('TEST-F07-05/08: retired tag remains occupied; all allowed serviceability transitions derive availability', async () => {
    const f = await fixture();
    for (const serviceability of ['RETIRED', 'MAINTENANCE', 'SERVICEABLE', 'RETIRED', 'RETIRED']) {
      const r = await write(`${assets}/${f.asset.id}`, { serviceability }, 'patch');
      expect(r.status).toBe(200);
      expect(r.body.data.available).toBe(serviceability === 'SERVICEABLE');
    }
    const before = await state();
    error(
      await write(assets, {
        equipmentModelId: f.model.id,
        assetCode: f.asset.assetCode
      }),
      409,
      'DUPLICATE_ASSET_CODE'
    );
    expect(await state()).toEqual(before);
  });
  it('TEST-F07-06/11: concurrent duplicate Model and Asset creates have exactly one winner', async () => {
    const f = await fixture();
    for (const [path, body, code] of [
      [models, { name: 'Unique', category: 'Unique' }, 'DUPLICATE_EQUIPMENT_MODEL'],
      [assets, { equipmentModelId: f.model.id, assetCode: 'UNIQUE' }, 'DUPLICATE_ASSET_CODE']
    ] as const) {
      const rs = await Promise.all([write(path, body), write(path, body)]);
      expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
      error(rs.find((r) => r.status === 409)!, 409, code);
    }
    expect(await db.asset.count({ where: { assetCode: 'UNIQUE' } })).toBe(1);
  });
  it('TEST-F07-07: every privileged operation enforces sessions, roles, Origin/CSRF with no writes', async () => {
    const f = await fixture();
    const before = await state();
    for (const [path, body, method] of [
      [models, { name: 'X', category: 'Y' }, 'post'],
      [`${models}/${f.model.id}`, { name: 'X' }, 'patch'],
      [assets, { equipmentModelId: f.model.id, assetCode: 'X' }, 'post'],
      [`${assets}/${f.asset.id}`, { serviceability: 'RETIRED' }, 'patch']
    ] as const) {
      error(await write(path, body, method, b, bcsrf), 403, 'FORBIDDEN');
      error(await request(app)[method](path).send(body), 401, 'UNAUTHENTICATED');
      error(
        await request(app)[method](path).set('Cookie', 'cpe_session=invalid').send(body),
        401,
        'UNAUTHENTICATED'
      );
      expect(
        (
          await c[method](path)
            .set('Origin', 'https://invalid.test')
            .set('X-CSRF-Token', csrf)
            .send(body)
        ).status
      ).toBe(403);
      expect((await c[method](path).set('Origin', origin).send(body)).status).toBe(403);
    }
    error(await b.get(models), 403, 'FORBIDDEN');
    error(await request(app).get(models), 401, 'UNAUTHENTICATED');
    expect((await b.get(assets)).status).toBe(200);
    expect((await b.get(`${assets}/${f.asset.id}`)).status).toBe(200);
    expect(await state()).toEqual(before);
    const revoked = request.agent(app);
    const login = await revoked
      .post('/api/v1/auth/login')
      .set('Origin', origin)
      .send({ email: 'f07-c@example.test', password });
    expect(login.status).toBe(200);
    await revoked
      .post('/api/v1/auth/logout')
      .set('Origin', origin)
      .set('X-CSRF-Token', login.body.data.csrfToken)
      .send({});
    error(await revoked.get(models), 401, 'UNAUTHENTICATED');
  });
  it('TEST-F07-09/10: any history prevents reassignment, including CANCELLED; no deletion', async () => {
    const f = await fixture();
    const req = await pending(f.asset.id);
    await b
      .post(`/api/v1/me/borrow-requests/${req.id}/cancel`)
      .set('Origin', origin)
      .set('X-CSRF-Token', bcsrf)
      .send({});
    const before = await state();
    error(
      await write(
        `${assets}/${f.asset.id}`,
        { equipmentModelId: f.other.id, serviceability: 'MAINTENANCE' },
        'patch'
      ),
      409,
      'ASSET_MODEL_IMMUTABLE'
    );
    expect(await state()).toEqual(before);
    expect((await c.delete(`${assets}/${f.asset.id}`)).status).toBe(404);
    expect((await c.delete(`${models}/${f.model.id}`)).status).toBe(404);
    expect(await state()).toEqual(before);
  });
  it('TEST-F07-09/15: new Model/Asset → request → checkout → reject retirement → return → retire preserves history and dueAt', async () => {
    const m = await write(models, { name: 'Journey', category: 'Test' });
    expect(m.status).toBe(201);
    const a = await write(assets, {
      equipmentModelId: m.body.data.id,
      assetCode: 'JOURNEY'
    });
    expect(a.status).toBe(201);
    const id = a.body.data.id;
    const req = await b
      .post('/api/v1/borrow-requests')
      .set('Origin', origin)
      .set('X-CSRF-Token', bcsrf)
      .send({ assetId: id });
    expect(req.status).toBe(201);
    const checked = await checkout(req.body.data.id);
    expect(checked.status).toBe(201);
    const before = await state();
    error(
      await write(`${assets}/${id}`, { serviceability: 'RETIRED' }, 'patch'),
      409,
      'ACTIVE_LOAN_RESTRICTION'
    );
    expect(await state()).toEqual(before);
    expect(
      (await write(`${assets}/${id}`, { serviceability: 'MAINTENANCE' }, 'patch')).status
    ).toBe(200);
    expect((await state()).loans).toEqual(before.loans);
    const ret = await write(`/api/v1/custodian/loans/${checked.body.data.loan.id}/return`, {});
    expect(ret.status).toBe(200);
    const returned = (await state()).loans;
    expect((await write(`${assets}/${id}`, { serviceability: 'RETIRED' }, 'patch')).status).toBe(
      200
    );
    expect((await state()).loans).toEqual(returned);
    expect((await b.get(`${assets}/${id}`)).body.data.available).toBe(false);
    expect(new Date(returned[0]!.dueAt!).getTime() - returned[0]!.checkedOutAt.getTime()).toBe(
      168 * 3600000
    );
  });
  it('TEST-F07-12: injected failure rolls back combined PATCH and hides SQL details', async () => {
    const f = await fixture();
    const before = await state();
    await db.$executeRawUnsafe(
      `CREATE FUNCTION f07_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'private-f07-sql-detail'; END $$`
    );
    await db.$executeRawUnsafe(
      `CREATE TRIGGER f07_fail BEFORE UPDATE ON "Asset" FOR EACH ROW EXECUTE FUNCTION f07_fail()`
    );
    try {
      const r = await write(
        `${assets}/${f.asset.id}`,
        { equipmentModelId: f.other.id, serviceability: 'RETIRED' },
        'patch'
      );
      expect(r.status).toBe(500);
      expect(JSON.stringify(r.body)).not.toContain('private-f07-sql-detail');
      expect(await state()).toEqual(before);
    } finally {
      await db.$executeRawUnsafe('DROP TRIGGER f07_fail ON "Asset"');
      await db.$executeRawUnsafe('DROP FUNCTION f07_fail()');
    }
  });
});
// Force actual API operations into the Asset lock queue, rather than relying on timing.
async function ordered(
  assetId: string,
  first: () => PromiseLike<request.Response>,
  second: () => PromiseLike<request.Response>
) {
  let release!: () => void, ready!: () => void;
  const gate = new Promise<void>((r) => (release = r)),
    locked = new Promise<void>((r) => (ready = r));
  const holder = db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Asset" WHERE "id"=${assetId} FOR UPDATE`;
      ready();
      await gate;
    },
    { timeout: 15000 }
  );
  const ops: Promise<request.Response>[] = [];
  let failure: unknown;
  try {
    await locked;
    for (const action of [first, second]) {
      let done = false;
      ops.push(
        Promise.resolve(action()).then((r) => {
          done = true;
          return r;
        })
      );
      let reached = false;
      for (let i = 0; i < 100; i++) {
        if (done)
          throw new Error(
            'API did not wait at Asset lock (missing endpoint or bypassed serialization)'
          );
        const rows = await db.$queryRaw<
          { n: bigint }[]
        >`SELECT count(*) AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE '%FROM "Asset"%' AND pid<>pg_backend_pid()`;
        if (Number(rows[0]!.n) >= ops.length) {
          reached = true;
          break;
        }
        await new Promise((r) => setTimeout(r, 20));
      }
      expect(reached).toBe(true);
    }
  } catch (e) {
    failure = e;
  } finally {
    release();
    await holder;
  }
  const rs = await Promise.all(ops);
  if (failure) throw failure;
  return rs;
}
describe('TEST-F07-09 synchronized administration/domain transactions', () => {
  it.each([true, false])('retirement vs checkout, admin first=%s', async (adminFirst) => {
    const f = await fixture(),
      req = await pending(f.asset.id);
    const admin = () => write(`${assets}/${f.asset.id}`, { serviceability: 'RETIRED' }, 'patch'),
      domain = () => checkout(req.id);
    const rs = await ordered(
      f.asset.id,
      ...((adminFirst ? [admin, domain] : [domain, admin]) as [typeof admin, typeof domain])
    );
    expect(rs.map((r) => r.status)).toEqual(adminFirst ? [200, 409] : [201, 409]);
    error(rs[1]!, 409, adminFirst ? 'ASSET_UNAVAILABLE' : 'ACTIVE_LOAN_RESTRICTION');
    expect(await db.loan.count({ where: { assetId: f.asset.id } })).toBe(adminFirst ? 0 : 1);
    expect((await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } })).serviceability).toBe(
      adminFirst ? 'RETIRED' : 'SERVICEABLE'
    );
  });
  it.each([true, false])('first request vs reassignment, admin first=%s', async (adminFirst) => {
    const f = await fixture();
    const admin = () => write(`${assets}/${f.asset.id}`, { equipmentModelId: f.other.id }, 'patch'),
      domain = () => write('/api/v1/borrow-requests', { assetId: f.asset.id }, 'post', b, bcsrf);
    const rs = await ordered(
      f.asset.id,
      ...((adminFirst ? [admin, domain] : [domain, admin]) as [typeof admin, typeof domain])
    );
    expect(rs.map((r) => r.status)).toEqual(adminFirst ? [200, 201] : [201, 409]);
    if (!adminFirst) error(rs[1]!, 409, 'ASSET_MODEL_IMMUTABLE');
    expect(await db.borrowRequest.count()).toBe(1);
    expect((await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } })).equipmentModelId).toBe(
      adminFirst ? f.other.id : f.model.id
    );
  });
  it.each([true, false])('maintenance vs checkout, admin first=%s', async (adminFirst) => {
    const f = await fixture(),
      req = await pending(f.asset.id);
    const admin = () =>
        write(`${assets}/${f.asset.id}`, { serviceability: 'MAINTENANCE' }, 'patch'),
      domain = () => checkout(req.id);
    const rs = await ordered(
      f.asset.id,
      ...((adminFirst ? [admin, domain] : [domain, admin]) as [typeof admin, typeof domain])
    );
    expect(rs.map((r) => r.status)).toEqual(adminFirst ? [200, 409] : [201, 200]);
    expect(await db.loan.count()).toBe(adminFirst ? 0 : 1);
    expect((await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } })).serviceability).toBe(
      'MAINTENANCE'
    );
  });
  it.each([true, false])('retirement vs return, admin first=%s', async (adminFirst) => {
    const f = await fixture();
    const checked = await checkout((await pending(f.asset.id)).id);
    expect(checked.status).toBe(201);
    const saved = await db.loan.findUniqueOrThrow({
      where: { id: checked.body.data.loan.id }
    });
    const admin = () => write(`${assets}/${f.asset.id}`, { serviceability: 'RETIRED' }, 'patch'),
      domain = () => write(`/api/v1/custodian/loans/${saved.id}/return`, {});
    const rs = await ordered(
      f.asset.id,
      ...((adminFirst ? [admin, domain] : [domain, admin]) as [typeof admin, typeof domain])
    );
    expect(rs.map((r) => r.status)).toEqual(adminFirst ? [409, 200] : [200, 200]);
    const after = await db.loan.findUniqueOrThrow({
      where: { id: saved.id }
    });
    expect(after).toEqual({
      ...saved,
      returnedAt: expect.any(Date),
      returnedById: custodian
    });
    expect((await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } })).serviceability).toBe(
      adminFirst ? 'SERVICEABLE' : 'RETIRED'
    );
  });
});

describe('F-07 additional input and preservation boundaries', () => {
  it.each([
    { assetCode: 'X' },
    { equipmentModelId: 'bad', assetCode: 'X' },
    { equipmentModelId: '31f81203-9156-4be0-8488-e72fdc734301', assetCode: '' },
    {
      equipmentModelId: '31f81203-9156-4be0-8488-e72fdc734301',
      assetCode: 'X',
      available: true
    },
    {
      equipmentModelId: '31f81203-9156-4be0-8488-e72fdc734301',
      assetCode: 'X',
      serviceability: 'INVALID'
    }
  ])('TEST-F07-04: invalid Asset POST %j', async (body) => {
    const before = await state();
    error(await write(assets, body), 400, 'INVALID_INPUT');
    expect(await state()).toEqual(before);
  });
  it('TEST-F07-09: completed Loan prevents reassignment; metadata edit preserves history', async () => {
    const f = await fixture();
    const checked = await checkout((await pending(f.asset.id)).id);
    expect(checked.status).toBe(201);
    expect(
      (await write(`/api/v1/custodian/loans/${checked.body.data.loan.id}/return`, {})).status
    ).toBe(200);
    const before = await state();
    error(
      await write(`${assets}/${f.asset.id}`, { equipmentModelId: f.other.id }, 'patch'),
      409,
      'ASSET_MODEL_IMMUTABLE'
    );
    expect(await state()).toEqual(before);
    expect((await write(`${models}/${f.model.id}`, { name: 'Renamed' }, 'patch')).status).toBe(200);
    const after = await state();
    expect(after.loans).toEqual(before.loans);
    expect(after.requests).toEqual(before.requests);
    expect(after.assets).toEqual(before.assets);
  });
  it('TEST-F07-09: concurrent partial administration preserves both allowed changes', async () => {
    const f = await fixture();
    const rs = await ordered(
      f.asset.id,
      () => write(`${assets}/${f.asset.id}`, { equipmentModelId: f.other.id }, 'patch'),
      () => write(`${assets}/${f.asset.id}`, { serviceability: 'MAINTENANCE' }, 'patch')
    );
    expect(rs.map((r) => r.status)).toEqual([200, 200]);
    expect(await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } })).toMatchObject({
      equipmentModelId: f.other.id,
      serviceability: 'MAINTENANCE',
      assetCode: f.asset.assetCode
    });
  });
});

it('TEST-F07-07: replayed revoked session and inactive Custodian cannot write', async () => {
  const f = await fixture(),
    before = await state();
  const agent = request.agent(app);
  const login = await agent
    .post('/api/v1/auth/login')
    .set('Origin', origin)
    .send({ email: 'f07-c@example.test', password });
  expect(login.status).toBe(200);
  const cookies = login.headers['set-cookie'] as unknown as string[];
  const cookie = cookies[0]!.split(';')[0]!;
  await agent
    .post('/api/v1/auth/logout')
    .set('Origin', origin)
    .set('X-CSRF-Token', login.body.data.csrfToken)
    .send({});
  error(
    await request(app)
      .patch(`${assets}/${f.asset.id}`)
      .set('Cookie', cookie)
      .set('Origin', origin)
      .set('X-CSRF-Token', login.body.data.csrfToken)
      .send({ serviceability: 'RETIRED' }),
    401,
    'UNAUTHENTICATED'
  );
  await db.user.update({ where: { id: custodian }, data: { isActive: false } });
  try {
    error(
      await write(`${assets}/${f.asset.id}`, { serviceability: 'RETIRED' }, 'patch'),
      401,
      'UNAUTHENTICATED'
    );
  } finally {
    await db.user.update({ where: { id: custodian }, data: { isActive: true } });
  }
  expect(await state()).toEqual(before);
});
it('TEST-F07-05: existing whitespace/long codes are read unchanged and never normalized by PATCH', async () => {
  const f = await fixture();
  const code = ' ' + 'L'.repeat(150) + ' ';
  await db.asset.update({ where: { id: f.asset.id }, data: { assetCode: code } });
  const patched = await write(
    `${assets}/${f.asset.id}`,
    { serviceability: 'MAINTENANCE' },
    'patch'
  );
  expect(patched.status).toBe(200);
  expect(patched.body.data.assetCode).toBe(code);
  expect((await b.get(`${assets}/${f.asset.id}`)).body.data.assetCode).toBe(code);
});
