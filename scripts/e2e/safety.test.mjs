import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { assertCleanEnvironment, assertOrigin, assertDatabaseTarget, assertPortFree } from './safety.mjs';

test('rejects inherited database, origin, port, and Docker overrides', () => {
  for (const name of ['DATABASE_URL', 'APP_ORIGIN', 'PORT', 'PGHOST', 'DOCKER_HOST', 'F06_TEST_CONTAINER']) {
    assert.throws(() => assertCleanEnvironment({ [name]: 'unsafe' }), /Refusing/);
  }
  assert.doesNotThrow(() => assertCleanEnvironment({ PATH: 'example' }));
});

test('permits only the exact approved origin and generated database target', () => {
  const db = 'borrowbase_sys01_e2e_1234567890abcdef12345678';
  assert.doesNotThrow(() => assertOrigin('http://127.0.0.1:5173'));
  for (const origin of ['http://localhost:5173', 'https://example.invalid', 'http://127.0.0.1:5173/']) assert.throws(() => assertOrigin(origin));
  assert.doesNotThrow(() => assertDatabaseTarget(`postgresql://runner:secret@127.0.0.1:15432/${db}?schema=public`, db, 15432, 'runner'));
  for (const url of [`postgresql://runner:secret@localhost:15432/${db}?schema=public`, `postgresql://runner:secret@127.0.0.1:15432/${db}?schema=public&host=other`, `postgresql://runner:secret@127.0.0.1:15432/unknown?schema=public`, `postgresql://other:secret@127.0.0.1:15432/${db}?schema=public`]) {
    assert.throws(() => assertDatabaseTarget(url, db, 15432, 'runner'));
  }
});

test('refuses an occupied port without connecting to its listener', async () => {
  const listener = createServer();
  await new Promise((resolve, reject) => { listener.once('error', reject); listener.listen(0, '::', resolve); });
  try { await assert.rejects(assertPortFree(listener.address().port), /unavailable/); }
  finally { await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve())); }
});
