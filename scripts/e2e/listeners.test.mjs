import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { spawnSync } from 'node:child_process';
import { assertListenerOwned } from './listeners.mjs';

test('accepts the owning PID and rejects another PID and wildcard binding', async () => {
  const server = createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try {
    const port = server.address().port;
    assert.doesNotThrow(() => assertListenerOwned(port, process.pid));
    assert.throws(() => assertListenerOwned(port, 1));
  } finally { await new Promise(resolve => server.close(resolve)); }
  const wildcard = createServer();
  await new Promise((resolve, reject) => { wildcard.once('error', reject); wildcard.listen(0, '0.0.0.0', resolve); });
  try { assert.throws(() => assertListenerOwned(wildcard.address().port, process.pid), /loopback/); }
  finally { await new Promise(resolve => wildcard.close(resolve)); }
});

test('fails closed on unsupported operating systems', () => {
  assert.throws(() => assertListenerOwned(3000, process.pid, 'unsupported'), /Unsupported platform/);
});

for (const port of [3000, 5173]) test(`startup refuses occupied port ${port} without stopping its owner`, async () => {
  const server = createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '::', resolve); });
  try {
    const result = spawnSync(process.execPath, ['scripts/e2e/startup-probe.mjs', '--probe'], { encoding: 'utf8', timeout: 5000 });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, new RegExp(`Port ${port} is unavailable`));
    assert.equal(server.listening, true);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
