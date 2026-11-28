// Run only against a disposable local PostgreSQL Docker container named below.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');

const container = process.env.F06_TEST_CONTAINER || '';
if (!/^borrowbase-f06-test-[a-z0-9]+$/.test(container)) throw new Error('Use a dedicated disposable F-06 test container');
const schema = `f06_gate_${randomBytes(8).toString('hex')}`;
const initial = readFileSync('prisma/migrations/20261107043000_init/migration.sql', 'utf8');
const f06 = readFileSync('prisma/migrations/20261128090000_f06_due_at/migration.sql', 'utf8');
const gatePath = 'prisma/migrations/20261129090000_f06_writer_guard/migration.sql';
const gate = existsSync(gatePath) ? readFileSync(gatePath, 'utf8') : '';
const args = ['exec', '-i', container, 'psql', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'];
function sql(input, scoped = true) {
  const result = spawnSync('docker', args, { input: (scoped ? `SET search_path TO "${schema}";\n` : '') + input, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || `psql exited ${result.status}`);
  return result.stdout.trim();
}
function reset() {
  sql(`DROP SCHEMA IF EXISTS "${schema}" CASCADE; CREATE SCHEMA "${schema}";`, false);
  sql(initial); sql(f06);
  sql(`INSERT INTO "User" (id,"normalizedEmail","displayName","passwordHash",role,"updatedAt") VALUES
    ('b','b','borrower','x','BORROWER',now()),('c','c','custodian','x','CUSTODIAN',now());
    INSERT INTO "EquipmentModel" (id,name,category,"updatedAt") VALUES ('m','model','test',now());
    INSERT INTO "Asset" (id,"equipmentModelId","assetCode","updatedAt") VALUES ('a','m','a',now()),('z','m','z',now());
    INSERT INTO "BorrowRequest" (id,"borrowerId","assetId",status,"fulfilledAt") VALUES ('r1','b','a','FULFILLED',now()),('r2','b','z','FULFILLED',now());`);
}
const oldInsert = `INSERT INTO "Loan" (id,"borrowRequestId","assetId","borrowerId","checkedOutById","checkedOutAt")
  VALUES ('l1','r1','a','b','c','2026-01-01 03:00:00');`;
const correct = `SELECT count(*) FROM "Loan" WHERE "dueAt" IS NULL OR "dueAt" <> "checkedOutAt" + interval '168 hours';`;
function runGate() { if (gate) sql(gate); }

test('F-06 writer-cutover gate', async t => {
  try {
    await t.test('repairs the migration gap and protects future old-writer inserts and updates', () => {
      reset(); sql(oldInsert); runGate();
      assert.equal(sql(correct), '0', 'gap Loan must be repaired');
      sql(`INSERT INTO "Loan" (id,"borrowRequestId","assetId","borrowerId","checkedOutById","checkedOutAt")
        VALUES ('l2','r2','z','b','c','2026-02-02 12:34:56.123');`);
      assert.equal(sql(correct), '0', 'old-writer insert must have a due date');
      sql(`UPDATE "Loan" SET "dueAt" = NULL WHERE id = 'l1';`);
      assert.equal(sql(correct), '0', 'old-writer update must not reintroduce a null');
    });
    await t.test('repeated gate execution preserves non-null values and is a no-op on existing data', () => {
      reset(); sql(oldInsert); runGate();
      sql(`UPDATE "Loan" SET "dueAt" = timestamp '2030-01-01' WHERE id = 'l1';`);
      const before = sql(`SELECT to_jsonb(l)::text FROM "Loan" l WHERE id = 'l1';`);
      runGate(); runGate();
      assert.equal(sql(`SELECT to_jsonb(l)::text FROM "Loan" l WHERE id = 'l1';`), before);
      assert.equal(sql(`SELECT count(*) FROM pg_trigger WHERE tgrelid = '"Loan"'::regclass AND tgname = 'Loan_dueAt_writer_guard' AND NOT tgisinternal;`), '1');
    });
    await t.test('a failed repair rolls back both the guard installation and all repair writes', () => {
      reset(); sql(oldInsert);
      sql(`INSERT INTO "Loan" (id,"borrowRequestId","assetId","borrowerId","checkedOutById","checkedOutAt")
        VALUES ('l2','r2','z','b','c','2026-02-02 12:34:56.123');`);
      sql(`CREATE FUNCTION fail_f06_repair() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected repair failure'; END $$;
        CREATE TRIGGER fail_f06_repair BEFORE UPDATE ON "Loan" FOR EACH ROW WHEN (NEW.id = 'l2') EXECUTE FUNCTION fail_f06_repair();`);
      assert.throws(() => runGate(), /injected repair failure/);
      assert.equal(sql(`SELECT count(*) FROM "Loan" WHERE "dueAt" IS NULL;`), '2');
      assert.equal(sql(`SELECT count(*) FROM pg_trigger WHERE tgrelid = '"Loan"'::regclass AND tgname = 'Loan_dueAt_writer_guard' AND NOT tgisinternal;`), '0');
    });
    await t.test('waits for an old transaction already writing before repairing its row', async () => {
      reset();
      const writer = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
      let errors = ''; writer.stderr.on('data', chunk => { errors += chunk; });
      const finished = new Promise((resolve, reject) => {
        writer.on('error', reject); writer.on('close', code => code === 0 ? resolve() : reject(new Error(errors)));
      });
      writer.stdin.end(`SET search_path TO "${schema}"; BEGIN; ${oldInsert} SELECT pg_sleep(2); COMMIT;`);
      let observed = false;
      for (let i = 0; i < 60; i++) {
        if (sql(`SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND query LIKE '%pg_sleep(2)%' AND wait_event = 'PgSleep';`) !== '0') { observed = true; break; }
        await new Promise(resolve => setTimeout(resolve, 30));
      }
      assert.ok(observed, 'old transaction must hold its write open');
      runGate(); await finished;
      assert.equal(sql(correct), '0', 'pre-existing transaction must be included in the repair');
    });
    await t.test('a legacy writer queued behind the gate is protected after it commits', async () => {
      reset();
      const start = input => {
        const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
        let errors = ''; child.stderr.on('data', chunk => { errors += chunk; });
        const done = new Promise((resolve, reject) => {
          child.on('error', reject); child.on('close', code => code === 0 ? resolve() : reject(new Error(errors)));
        });
        child.stdin.end(`SET search_path TO "${schema}"; ${input}`);
        return done;
      };
      const writer = start(`BEGIN; ${oldInsert} SELECT pg_sleep(4); COMMIT;`);
      let sleeping = false;
      for (let i = 0; i < 60; i++) {
        if (sql(`SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND query LIKE '%pg_sleep(4)%' AND wait_event = 'PgSleep';`) !== '0') { sleeping = true; break; }
        await new Promise(resolve => setTimeout(resolve, 30));
      }
      assert.ok(sleeping, 'first writer must be in flight');
      const gating = start(gate);
      let waiting = false;
      for (let i = 0; i < 60; i++) {
        if (sql(`SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND query LIKE 'LOCK TABLE "Loan"%' AND wait_event_type = 'Lock';`) !== '0') { waiting = true; break; }
        await new Promise(resolve => setTimeout(resolve, 30));
      }
      assert.ok(waiting, 'gate must be queued behind the first writer');
      const queuedWriter = start(`INSERT INTO "Loan" (id,"borrowRequestId","assetId","borrowerId","checkedOutById","checkedOutAt")
        VALUES ('l2','r2','z','b','c','2026-02-02 12:34:56.123');`);
      await Promise.all([writer, gating, queuedWriter]);
      assert.equal(sql(`SELECT count(*) FROM "Loan";`), '2');
      assert.equal(sql(correct), '0', 'both in-flight and queued writers must have due dates');
    });
  } finally { sql(`DROP SCHEMA IF EXISTS "${schema}" CASCADE;`, false); }
});
