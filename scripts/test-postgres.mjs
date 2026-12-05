import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { assertOwnedContainer, assertLocalDockerEndpoint } from './postgres-safety.mjs';

// This runner never accepts a database, container, port, or origin from its caller.
const prohibited = /^(DATABASE_URL|DIRECT_URL|SYS01_TEST_DATABASE|F06_TEST_CONTAINER|F10_OWNED_.*|APP_ORIGIN|PG[A-Z_]+|DOCKER_HOST|DOCKER_CONTEXT|DOCKER_TLS_VERIFY|DOCKER_CERT_PATH)$/i;
const inherited = Object.keys(process.env).filter(key => prohibited.test(key));
if (inherited.length) throw new Error(`Refusing inherited connection overrides: ${inherited.join(', ')}`);
if (process.argv.length !== 2) throw new Error('This runner accepts no arguments or external resource overrides');
const requestedSuite = process.env.BORROWBASE_TEST_SUITE;
if (requestedSuite !== undefined && !/^(auth|f02|f03|f04|f05|f06_checkout|f06_loans|f07|foundation|seed|f09|nfr05|f10|f10_fault)$/.test(requestedSuite)) {
  throw new Error('Refusing unknown named suite.');
}

const nonce = randomBytes(12).toString('hex');
const secret = randomBytes(24).toString('hex');
const image = 'postgres:16@sha256:63e83b5a3dc36a917dccb76fe1bd2ac51f1ec9c1deb47ff20d4f04233bf6eae9';
const label = 'org.borrowbase.wp01.owner';
const resources = [];
let interrupted = false;
let activeChild;
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  interrupted = true;
  if (activeChild) activeChild.kill();
});
function checkInterrupted() { if (interrupted) throw new Error('Interrupted; cleaning up owned resources'); }
const baseEnv = { ...process.env, SYS01_TEST_DATABASE: 'true', SEED_BORROWER_PASSWORD: 'local-borrower-password', SEED_CUSTODIAN_PASSWORD: 'local-custodian-password' };
const run = (command, args, options = {}) => {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.error || result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.error?.code ?? 'unknown'})${options.stdio === 'inherit' ? '' : `: ${(result.stderr || '').replaceAll(secret, '[redacted]')}`}`);
  return result.stdout?.trim() ?? '';
};
const docker = (...args) => run('docker', args);
const node = (args, env = baseEnv) => new Promise((resolve, reject) => {
  checkInterrupted();
  const child = spawn(process.execPath, args, { env, stdio: 'inherit' });
  activeChild = child;
  child.once('error', reject);
  child.once('close', (code, signal) => {
    activeChild = undefined;
    if (interrupted || code !== 0) reject(new Error(`Child failed or interrupted (${signal || code})`));
    else resolve();
  });
});
const inspect = id => JSON.parse(docker('inspect', id))[0];
function assertOwned(id, name) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Refusing resource without exact container ID');
  const c = inspect(id);
  assertOwnedContainer(c, id, name, label, nonce, image);
  return c;
}
function create(name, networkArgs) {
  const id = docker('create', '--name', name, '--label', `${label}=${nonce}`, ...networkArgs, '-e', `POSTGRES_PASSWORD=${secret}`, image);
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Docker did not return an exact container ID');
  resources.push({ id, name });
  assertOwned(id, name);
  docker('start', id);
  return id;
}
async function ready(id) {
  for (let i = 0; i < 60; i++) {
    checkInterrupted();
    const result = spawnSync('docker', ['exec', id, 'pg_isready', '-U', 'postgres', '-d', 'postgres'], { stdio: 'ignore' });
    if (result.status === 0) return;
    await delay(1000);
  }
  throw new Error('Owned PostgreSQL container did not become ready');
}
const perl = `$SIG{CHLD}="IGNORE"; my $s=IO::Socket::INET->new(LocalAddr=>"0.0.0.0",LocalPort=>5433,Listen=>20,ReuseAddr=>1) or die $!; while(my $c=$s->accept){my $p=fork(); die unless defined $p; if(!$p){close $s; my $d=IO::Socket::INET->new(PeerAddr=>"127.0.0.1",PeerPort=>5432) or die $!; my $sel=IO::Select->new($c,$d); while(my @r=$sel->can_read){for my $f(@r){my $n=sysread($f,my $b,65536); exit unless $n; my $t=$f==$c?$d:$c; while(length $b){my $w=syswrite($t,$b); exit unless $w; substr($b,0,$w,"");}}} exit;} close $c;}`;
let failed = false;
try {
  assertLocalDockerEndpoint(docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'));
  const name = `borrowbase-wp01-${nonce}`;
  const id = create(name, ['-p', '127.0.0.1::5432', '-p', '127.0.0.1::5433']);
  await ready(id);
  const c = assertOwned(id, name);
  const binding = port => {
    const entries = c.NetworkSettings.Ports[`${port}/tcp`];
    if (!entries || entries.length !== 1 || entries[0].HostIp !== '127.0.0.1' || !/^\d+$/.test(entries[0].HostPort)) throw new Error('Refusing unsafe Docker port binding');
    return entries[0].HostPort;
  };
  const pgPort = binding(5432), forwardPort = binding(5433);
  docker('exec', '-d', id, 'perl', '-MIO::Socket::INET', '-MIO::Select', '-e', perl);
  const suites = [
    ['auth', 'backend/tests/auth.postgres.test.ts'], ['f02', 'backend/tests/f02.postgres.test.ts'],
    ['f03', 'backend/tests/f03.postgres.test.ts'], ['f04', 'backend/tests/f04.postgres.test.ts'],
    ['f05', 'backend/tests/f05.postgres.test.ts'], ['f06_checkout', 'backend/tests/f06.checkout.postgres.test.ts'],
    ['f06_loans', 'backend/tests/f06.loans.postgres.test.ts'], ['f07', 'backend/tests/f07.postgres.test.ts'],
    ['foundation', 'prisma/tests/foundation.test.ts'], ['seed', 'prisma/seed-tests/seed.postgres.test.ts'],
    ['f09', 'backend/tests/f09.restart.postgres.test.ts'],
    ['nfr05', 'backend/tests/nfr05.http.postgres.test.ts'],
    ['f10', 'backend/tests/f10.postgres.test.ts'],
    ['f10_fault', 'backend/tests/f10.fault.postgres.test.ts'],
  ];
  for (const [suite, test] of suites.filter(([suite]) => requestedSuite === undefined || suite === requestedSuite)) {
    checkInterrupted();
    assertOwned(id, name);
    // F-04 hard-codes this name; it is safe only inside this unique container.
    const db = suite === 'f04' ? 'borrowbase_sys01_f02_test' : `borrowbase_sys01_${suite}_${nonce}`;
    if (!/^borrowbase_sys01_[a-z0-9_]+$/.test(db)) throw new Error('Refusing unknown database');
    docker('exec', id, 'createdb', '-U', 'postgres', db);
    const identity = docker('exec', id, 'psql', '-XAt', '-U', 'postgres', '-d', db, '-c', 'SELECT current_database(), current_user');
    if (identity !== `${db}|postgres`) throw new Error('Database identity mismatch');
    const port = suite === 'f05' ? forwardPort : pgPort;
    const url = `postgresql://postgres:${secret}@127.0.0.1:${port}/${db}?schema=public`;
    const env = { ...baseEnv, DATABASE_URL: url, ...(suite === 'f10_fault' ? { F10_OWNED_CONTAINER: id, F10_OWNED_NONCE: nonce } : {}) };
    console.log(`\nWP-01 suite ${suite}: owned container ${id.slice(0, 12)}, database ${db}`);
    await node(['node_modules/prisma/build/index.js', 'migrate', 'deploy'], env);
    if (suite === 'auth') await node(['node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts'], env);
    await node(['node_modules/vitest/vitest.mjs', 'run', test], env);
  }
  if (requestedSuite === undefined) {
    const f06name = `borrowbase-f06-test-${nonce}`;
    const f06 = create(f06name, ['--network', 'none']);
    await ready(f06);
    assertOwned(f06, f06name);
    console.log(`\nWP-01 F-06 migration and rollout: owned container ${f06.slice(0, 12)}`);
    await node(['--test', 'prisma/tests/f06-migration.test.cjs', 'prisma/tests/f06-rollout.test.cjs', 'prisma/tests/populated-upgrade.test.cjs'], { ...baseEnv, F06_TEST_CONTAINER: f06name });
  }
} catch (error) {
  failed = true;
  console.error(`WP-01 FAILED: ${String(error.message).replaceAll(secret, '[redacted]')}`);
} finally {
  for (const { id, name } of resources.reverse()) {
    try {
      assertOwned(id, name);
      docker('rm', '-f', '-v', id);
      console.log(`Removed verified owned container ${id.slice(0, 12)}`);
    } catch (error) {
      failed = true;
      console.error(`Cleanup refused or failed for ${id.slice(0, 12)}: ${error.message}`);
    }
  }
}
if (failed) process.exitCode = 1;
