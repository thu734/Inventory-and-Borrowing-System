import { describe, expect, it } from 'vitest';
import { e2eListenHost } from '../../src/config/env.ts';

describe('E2E listener host', () => {
  it('uses loopback only when explicitly enabled in test mode', () => {
    expect(e2eListenHost('test', 'true')).toBe('127.0.0.1');
    for (const mode of ['production', 'development']) expect(e2eListenHost(mode, 'true')).toBeUndefined();
    for (const flag of [undefined, 'false', 'TRUE']) expect(e2eListenHost('test', flag)).toBeUndefined();
  });
});
