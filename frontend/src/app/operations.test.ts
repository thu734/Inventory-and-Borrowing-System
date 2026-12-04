import { afterEach, expect, it } from 'vitest';
import { confirmOperation, getOperations, setOperationScope, startOperation } from './operations';
afterEach(() => setOperationScope(''));
it('holds pending and uncertain writes across task navigation until explicit reconciliation', () => {
  setOperationScope('session-a');
  const finish = startOperation('/borrow-requests', { assetId: 'owned' })!;
  expect(getOperations()[0].state).toBe('pending');
  expect(() => startOperation('/assets', {})).toThrow(/Review/);
  finish('uncertain');
  expect(() => startOperation('/borrow-requests', { assetId: 'owned' })).toThrow(/Review/);
  confirmOperation(getOperations()[0].key);
  expect(getOperations()).toEqual([]);
});
it('ignores old-session completion and never preserves private state after identity changes', () => {
  setOperationScope('old-session');
  const finish = startOperation('/assets', { assetCode: 'draft' })!;
  setOperationScope('new-session');
  startOperation('/equipment-models', { name: 'new' });
  finish('uncertain');
  expect(getOperations()).toHaveLength(1);
  expect(getOperations()[0].path).toBe('/equipment-models');
});
it('does not treat login/logout as domain mutations', () => {
  setOperationScope('session');
  expect(startOperation('/auth/logout', {})).toBeUndefined();
  expect(getOperations()).toEqual([]);
});
