import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertOwnedContainer, assertLocalDockerEndpoint } from './postgres-safety.mjs';

test('refuses unowned, renamed, wrong-image and partial-ID containers', () => {
  const id = 'a'.repeat(64), name = 'borrowbase-wp01-test', label = 'owner', nonce = 'test', image = 'image';
  const owned = { Id: id, Name: `/${name}`, Config: { Labels: { [label]: nonce }, Image: image } };
  assert.doesNotThrow(() => assertOwnedContainer(owned, id, name, label, nonce, image));
  for (const bad of [null, { ...owned, Id: 'b'.repeat(64) }, { ...owned, Name: '/other' }, { ...owned, Config: { ...owned.Config, Labels: {} } }, { ...owned, Config: { ...owned.Config, Image: 'other' } }]) {
    assert.throws(() => assertOwnedContainer(bad, id, name, label, nonce, image), /Refusing/);
  }
  assert.throws(() => assertOwnedContainer(owned, id.slice(0, 12), name, label, nonce, image), /Refusing/);
});

test('rejects remote and malformed Docker endpoints', () => {
  for (const endpoint of ['tcp://127.0.0.1:2375', 'ssh://host', 'https://example.invalid', '', 'unix:///tmp/a?host=other']) assert.throws(() => assertLocalDockerEndpoint(endpoint));
  for (const endpoint of ['unix:///var/run/docker.sock', 'npipe:////./pipe/dockerDesktopLinuxEngine']) assert.doesNotThrow(() => assertLocalDockerEndpoint(endpoint));
});
