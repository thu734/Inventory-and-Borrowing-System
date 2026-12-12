import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { assertLocalDockerEndpoint, assertOwnedContainer } from '../postgres-safety.mjs';
import { assertCleanEnvironment, assertOrigin, assertDatabaseTarget, assertPortFree } from './safety.mjs';
import { assertListenerOwned, listeners } from './listeners.mjs';

const mode = process.argv[2];
if (process.argv.length !== 3 || !['--probe', '--fail-after-ready', '--hold', '--smoke', '--fail-after-fixtures', '--hold-after-smoke', '--baseline', '--baseline-no-artifacts'].includes(mode)) throw new Error('Invalid E2E runner mode');
assertCleanEnvironment(process.env);
assertOrigin('http://127.0.0.1:5173');
await assertPortFree(3000);
await assertPortFree(5173);

const nonce = randomBytes(12).toString('hex');
const secret = randomBytes(24).toString('hex');
const name = `borrowbase-e2e-startup-${nonce}`;
const db = `borrowbase_sys01_e2e_${nonce}`;
const image = 'postgres:16@sha256:63e83b5a3dc36a917dccb76fe1bd2ac51f1ec9c1deb47ff20d4f04233bf6eae9';
const label = 'org.borrowbase.e2e.owner';
let id;
let interrupted = false;
const children = [];
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { interrupted = true; });
const docker = (...args) => {
  const r = spawnSync('docker', args, { encoding: 'utf8', timeout: 30000 });
  if (r.status !== 0 || r.error) throw new Error(`Docker command failed: ${(r.stderr || r.error?.message || '').replaceAll(secret, '[redacted]')}`);
  return r.stdout.trim();
};
const owned = () => {
  if (!/^[a-f0-9]{64}$/.test(id || '')) throw new Error('Missing exact container ID');
  const data = JSON.parse(docker('inspect', id))[0];
  assertOwnedContainer(data, id, name, label, nonce, image);
  return data;
};
const start = (label, args, cwd, env) => {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'ignore', 'ignore'] });
  child.on('error', () => {});
  children.push({ label, child });
  if (!child.pid) throw new Error(`Could not start ${label}`);
  console.log(`${label} spawned PID ${child.pid}`);
  return child;
};
async function waitFor(check, description, child) {
  let last;
  for (let n = 0; n < 100; n++) {
    if (interrupted) throw new Error('Interrupted');
    if (child && (child.exitCode !== null || child.signalCode !== null)) throw new Error(`${description} child exited`);
    try { if (await check()) return; } catch (error) { last = error; }
    await delay(100);
  }
  throw new Error(`${description} timed out: ${last?.message || 'not ready'}`);
}
let failed = false;
let prisma;
let fixturePassword;
try {
  assertLocalDockerEndpoint(docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'));
  id = docker('create', '--name', name, '--label', `${label}=${nonce}`, '-p', '127.0.0.1::5432', '-e', `POSTGRES_PASSWORD=${secret}`, '-e', `POSTGRES_DB=${db}`, image);
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Invalid container ID');
  owned();
  docker('start', id);
  // The entrypoint's temporary initialization server listens only on a socket.
  await waitFor(() => spawnSync('docker', ['exec', id, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres', '-d', db], { stdio: 'ignore' }).status === 0, 'PostgreSQL');
  const info = owned();
  const bindings = info.NetworkSettings.Ports['5432/tcp'];
  if (bindings?.length !== 1 || bindings[0].HostIp !== '127.0.0.1' || !/^\d+$/.test(bindings[0].HostPort)) throw new Error('Unsafe database port binding');
  const port = bindings[0].HostPort;
  const url = `postgresql://postgres:${secret}@127.0.0.1:${port}/${db}?schema=public`;
  assertDatabaseTarget(url, db, port, 'postgres');
  const identity = docker('exec', id, 'psql', '-XAt', '-U', 'postgres', '-d', db, '-c', 'SELECT current_database(), current_user, (pg_control_system()).system_identifier');
  if (!new RegExp(`^${db}\\|postgres\\|[0-9]+$`).test(identity)) throw new Error('Database identity mismatch');
  console.log(`Owned PostgreSQL ${id.slice(0, 12)} database ${db}, loopback port ${port}`);
  const env = { ...process.env, NODE_ENV: 'test', PORT: '3000', DATABASE_URL: url, APP_ORIGIN: 'http://127.0.0.1:5173', CSRF_SECRET: randomBytes(32).toString('hex'), BORROWBASE_E2E_LOOPBACK: 'true' };
  const api = start('API', ['backend/src/server.ts'], process.cwd(), env);
  await waitFor(() => { assertListenerOwned(3000, api.pid); return true; }, 'API listener ownership', api);
  console.log(`API ownership verified: 127.0.0.1:3000 PID ${api.pid}`);
  const vite = start('Vite', ['../node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5173', '--strictPort'], 'frontend', { ...process.env, NODE_ENV: 'test' });
  await waitFor(() => { assertListenerOwned(5173, vite.pid); return true; }, 'Vite listener ownership', vite);
  console.log(`Vite ownership verified: 127.0.0.1:5173 PID ${vite.pid}`);
  // Revalidate ownership before issuing any HTTP request.
  assertListenerOwned(3000, api.pid); assertListenerOwned(5173, vite.pid);
  const apiResponse = await fetch('http://127.0.0.1:3000/api/ready', { signal: AbortSignal.timeout(5000), redirect: 'error' });
  const webResponse = await fetch('http://127.0.0.1:5173/', { signal: AbortSignal.timeout(5000), redirect: 'error' });
  if (!apiResponse.ok || !webResponse.ok) throw new Error('Owned application readiness failed');
  console.log('Owned application readiness verified');
  if (mode === '--fail-after-ready') throw new Error('Controlled failure after ownership verification');
  if (mode === '--hold') {
    console.log('Holding verified owned processes until interrupted');
    while (!interrupted) await delay(100);
    throw new Error('Interrupted after ownership verification');
  }
  if (['--smoke', '--fail-after-fixtures', '--hold-after-smoke', '--baseline', '--baseline-no-artifacts'].includes(mode)) {
    const { PrismaClient } = await import('@prisma/client');
    prisma = new PrismaClient({ datasources: { db: { url } } });
    const verify = async () => {
      if (interrupted) throw new Error('Interrupted');
      owned(); assertListenerOwned(3000, api.pid); assertListenerOwned(5173, vite.pid);
      assertOrigin(env.APP_ORIGIN); assertDatabaseTarget(url, db, port, 'postgres');
      const [row] = await prisma.$queryRaw`SELECT current_database() AS name, current_user AS role, (pg_control_system()).system_identifier::text AS system_id`;
      if (`${row.name}|${row.role}|${row.system_id}` !== identity) throw new Error('TCP database identity mismatch');
    };
    await verify();
    console.log('Verified TCP database identity and owned application processes before writes');
    fixturePassword = randomBytes(24).toString('hex');
    const testEnv = { ...env, SEED_BORROWER_PASSWORD: fixturePassword, SEED_CUSTODIAN_PASSWORD: fixturePassword };
    const step = async (label, args) => {
      await verify();
      const child = start(label, args, process.cwd(), testEnv);
      await waitFor(() => child.exitCode !== null || child.signalCode !== null, `${label} completion`);
      if (child.exitCode !== 0 || child.signalCode) throw new Error(`${label} failed`);
    };
    await step('Prisma migrations', ['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
    console.log('Committed migrations applied');
    await step('Normal seed', ['node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts']);
    console.log('Normal seed applied');
    await verify();
    const { createFixtures } = await import('./fixtures.mjs');
    await createFixtures(prisma, fixturePassword);
    if (mode === '--fail-after-fixtures') throw new Error('Controlled failure after fixtures');
    await verify();
    if (mode === '--baseline' || mode === '--baseline-no-artifacts') {
      const { runBaseline } = await import('./baseline.mjs');
      const results = await runBaseline(fixturePassword, prisma, verify, { artifacts: mode === '--baseline' });
      if (results.length !== 12) throw new Error('Baseline must execute all twelve required cases');
      if (results.some(result => result.status !== 'PASS')) throw new Error('One or more implemented baseline cases failed');
      console.log('All B-01–B-12 automated baseline scenarios passed; manual visual review remains required.');
    } else {
      const { browserSmoke } = await import('./smoke.mjs');
      await browserSmoke(fixturePassword, () => { owned(); assertListenerOwned(3000, api.pid); assertListenerOwned(5173, vite.pid); });
    }
    if (mode === '--hold-after-smoke') {
      console.log('Holding after browser smoke until interrupted');
      while (!interrupted) await delay(100);
      throw new Error('Interrupted after browser smoke');
    }
  }
} catch (error) {
  failed = true;
  const message = String(error.message);
  const sanitized = message.replaceAll(secret, '[redacted]');
  console.error(`Startup probe failed: ${message.includes('Invalid \`prisma.') ? 'Database operation failed; details withheld' : (fixturePassword ? sanitized.replaceAll(fixturePassword, '[redacted]') : sanitized)}`);
} finally {
  if (prisma) { try { await prisma.$disconnect(); } catch { failed = true; console.error('Prisma disconnect failed'); } }
  for (const { label: childName, child } of children.reverse()) {
    if (child.exitCode === null && child.signalCode === null) {
      const closed = new Promise(resolve => child.once('close', resolve));
      child.kill('SIGTERM');
      const result = await Promise.race([closed.then(() => 'closed'), delay(7000).then(() => 'timeout')]);
      if (result !== 'closed') { failed = true; console.error(`${childName} PID ${child.pid} did not exit; refusing further cleanup`); }
      else console.log(`${childName} PID ${child.pid} exited`);
    }
  }
  if (children.some(({ child }) => child.exitCode === null && child.signalCode === null)) {
    failed = true;
    console.error('Owned child still running; database container retained for manual inspection');
  } else if (id) {
    try { owned(); docker('rm', '-f', '-v', id); console.log(`Removed verified owned PostgreSQL ${id.slice(0, 12)}`); }
    catch (error) { failed = true; console.error(`Container cleanup refused: ${error.message}`); }
  }
  for (const port of [3000, 5173]) {
    try { if (listeners(port).length) console.log(`Port ${port} has a listener after cleanup; no unrelated process was stopped`); }
    catch { failed = true; console.error(`Could not verify port ${port} after cleanup`); }
  }
}
if (interrupted || failed) process.exitCode = 1;
