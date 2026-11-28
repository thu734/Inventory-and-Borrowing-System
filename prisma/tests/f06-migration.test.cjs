// Run with node --test prisma/tests/f06-migration.test.cjs against a disposable
// Docker PostgreSQL container named borrowbase-f06-test-<unique suffix>.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');

const container = process.env.F06_TEST_CONTAINER || '';
if (!/^borrowbase-f06-test-[a-z0-9]+$/.test(container)) throw new Error('F06_TEST_CONTAINER must name a dedicated disposable test container');
const schema = `f06_${randomBytes(8).toString('hex')}`;
const migrationPath = 'prisma/migrations/20261128090000_f06_due_at/migration.sql';
// On the pre-F-06 baseline, exercise the unchanged schema rather than failing
// at file loading. The assertions below then report the missing DB capability.
const migration = existsSync(migrationPath) ? readFileSync(migrationPath, 'utf8') : '';
const init = readFileSync('prisma/migrations/20261107043000_init/migration.sql', 'utf8');
const backfill = migration.match(/UPDATE "Loan"[\s\S]*?WHERE "dueAt" IS NULL;/)?.[0];
function sql(input, scoped = true) {
  const result = spawnSync('docker', ['exec', '-i', container, 'psql', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], {
    input: (scoped ? `SET search_path TO "${schema}";\n` : '') + input, encoding: 'utf8',
  });
  if (result.status !== 0) throw new Error(result.stderr || `psql exited ${result.status}`);
  return result.stdout.trim();
}
function reset() {
  sql(`DROP SCHEMA IF EXISTS "${schema}" CASCADE; CREATE SCHEMA "${schema}";`, false);
  sql(init);
}
function migrate() {
  if (migration) sql(migration);
  assert.equal(sql(`SELECT count(*) FROM information_schema.columns WHERE table_schema = '${schema}' AND table_name = 'Loan' AND column_name = 'dueAt';`), '1', 'Loan.dueAt must exist after migrations');
}
const fixtures = `
INSERT INTO "User" (id,"normalizedEmail","displayName","passwordHash",role,"updatedAt") VALUES
 ('b','b','borrower','x','BORROWER',now()), ('c','c','custodian','x','CUSTODIAN',now());
INSERT INTO "EquipmentModel" (id,name,category,"updatedAt") VALUES ('m','model','category',now());
INSERT INTO "Asset" (id,"equipmentModelId","assetCode","updatedAt") VALUES ('a','m','a',now()),('z','m','z',now());
INSERT INTO "BorrowRequest" (id,"borrowerId","assetId",status,"fulfilledAt") VALUES
 ('r1','b','a','FULFILLED',now()),('r2','b','z','FULFILLED',now());
INSERT INTO "Loan" (id,"borrowRequestId","assetId","borrowerId","checkedOutById","checkedOutAt","returnedAt","returnedById") VALUES
 ('l1','r1','a','b','c','2026-01-01 03:00:00',NULL,NULL),
 ('l2','r2','z','b','c','2026-02-02 12:34:56.123','2026-02-05','c');`;
const snapshot = `SELECT json_agg(to_jsonb(l) - 'dueAt' ORDER BY id)::text FROM "Loan" l;`;

test('F-06 migration preserves historical loans and supports safe backfills', async t => {
  try {
    await t.test('empty database migrates', () => { reset(); migrate(); assert.equal(sql('SELECT count(*) FROM "Loan" WHERE "dueAt" IS NULL;'), '0'); });
    await t.test('active and returned loans retain fields and receive exactly 168 hours', () => {
      reset(); sql(fixtures); const before = sql(snapshot); migrate();
      assert.equal(sql(snapshot), before);
      assert.equal(sql(`SELECT count(*) FROM "Loan" WHERE "dueAt" IS NULL OR "dueAt" <> "checkedOutAt" + interval '168 hours';`), '0');
    });
    await t.test('partial and repeated backfills preserve existing values', () => {
      reset(); sql(fixtures); migrate();
      assert.ok(backfill, 'migration must contain a NULL-only backfill');
      sql(`UPDATE "Loan" SET "dueAt" = CASE WHEN id = 'l1' THEN NULL ELSE timestamp '2030-01-01' END;`);
      sql(backfill); const first = sql('SELECT json_agg(to_jsonb(l) ORDER BY id)::text FROM "Loan" l;');
      assert.equal(sql(`SELECT count(*) FROM "Loan" WHERE "dueAt" IS NULL;`), '0');
      assert.equal(sql(`SELECT count(*) FROM "Loan" WHERE id='l2' AND "dueAt"=timestamp '2030-01-01';`), '1');
      sql(backfill); assert.equal(sql('SELECT json_agg(to_jsonb(l) ORDER BY id)::text FROM "Loan" l;'), first);
    });
    await t.test('failed backfill rolls back the transaction', () => {
      reset(); sql(fixtures); migrate();
      assert.ok(backfill, 'migration must contain a NULL-only backfill');
      sql('UPDATE "Loan" SET "dueAt" = NULL;');
      assert.throws(() => sql(`BEGIN; ${backfill} SELECT 1/0; COMMIT;`));
      assert.equal(sql('SELECT count(*) FROM "Loan" WHERE "dueAt" IS NULL;'), '2');
    });
  } finally { sql(`DROP SCHEMA IF EXISTS "${schema}" CASCADE;`, false); }
});
