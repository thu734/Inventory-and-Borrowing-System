const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const container = process.env.F06_TEST_CONTAINER || '';
if (!/^borrowbase-f06-test-[a-z0-9]+$/.test(container)) throw new Error('Requires the runner-owned disposable container');
const schema = `upgrade_${randomBytes(8).toString('hex')}`;
const versions = ['20261107043000_init', '20261107070000_f03_pending_request_uniqueness', '20261126090000_lab7_request_cancellation', '20261128090000_f06_due_at', '20261129090000_f06_writer_guard'];
function sql(input, scoped = true) {
  const result = spawnSync('docker', ['exec', '-i', container, 'psql', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: (scoped ? `SET search_path TO "${schema}";\n` : '') + input, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || 'psql failed');
  return result.stdout.trim();
}
function migrate(version) { sql(readFileSync(`prisma/migrations/${version}/migration.sql`, 'utf8')); }
const snapshot = `SELECT jsonb_build_object('users',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM "User" x),'models',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM "EquipmentModel" x),'assets',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM "Asset" x),'requests',(SELECT jsonb_agg(to_jsonb(x) - 'cancelledAt' ORDER BY id) FROM "BorrowRequest" x),'loans',(SELECT jsonb_agg(to_jsonb(x) - 'dueAt' ORDER BY id) FROM "Loan" x))::text;`;
test('complete populated upgrade preserves all existing identities and relationships', () => {
  try {
    sql(`CREATE SCHEMA "${schema}";`, false);
    migrate(versions[0]);
    sql(`INSERT INTO "User" (id,"normalizedEmail","displayName","passwordHash",role,"updatedAt") VALUES ('b','b@example.test','Borrower','hash','BORROWER','2026-01-01'),('c','c@example.test','Custodian','hash','CUSTODIAN','2026-01-01');
      INSERT INTO "EquipmentModel" (id,name,category,description,"updatedAt") VALUES ('m','Model','Category','Description','2026-01-01');
      INSERT INTO "Asset" (id,"equipmentModelId","assetCode",serviceability,"updatedAt") VALUES ('a','m','ASSET-A','SERVICEABLE','2026-01-01'),('z','m','ASSET-Z','MAINTENANCE','2026-01-01');
      INSERT INTO "BorrowRequest" (id,"borrowerId","assetId",status,"createdAt","fulfilledAt") VALUES ('r1','b','a','FULFILLED','2026-01-01','2026-01-02'),('r2','b','z','FULFILLED','2026-02-01','2026-02-02');
      INSERT INTO "Loan" (id,"borrowRequestId","assetId","borrowerId","checkedOutById","checkedOutAt","returnedAt","returnedById") VALUES ('l1','r1','a','b','c','2026-01-02',NULL,NULL),('l2','r2','z','b','c','2026-02-02','2026-02-05','c');`);
    const before = sql(snapshot);
    migrate(versions[1]); migrate(versions[2]); migrate(versions[3]); migrate(versions[4]);
    assert.equal(sql(snapshot), before);
    assert.equal(sql(`SELECT count(*) FROM "Loan" WHERE "dueAt" = "checkedOutAt" + interval '168 hours';`), '2');
    assert.equal(sql(`SELECT count(*) FROM "BorrowRequest" WHERE "cancelledAt" IS NULL;`), '2');
    assert.equal(sql(`SELECT count(*) FROM "Loan" l JOIN "BorrowRequest" r ON r.id=l."borrowRequestId" AND r."borrowerId"=l."borrowerId" AND r."assetId"=l."assetId" JOIN "Asset" a ON a.id=l."assetId" JOIN "EquipmentModel" m ON m.id=a."equipmentModelId" JOIN "User" b ON b.id=l."borrowerId" JOIN "User" c ON c.id=l."checkedOutById" WHERE l.id IN ('l1','l2');`), '2');
    assert.equal(sql(`SELECT count(*) FROM pg_trigger WHERE tgrelid='"Loan"'::regclass AND tgname='Loan_dueAt_writer_guard' AND NOT tgisinternal;`), '1');
  } finally { sql(`DROP SCHEMA IF EXISTS "${schema}" CASCADE;`, false); }
});
