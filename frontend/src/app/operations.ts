// One small session-scoped ledger. No payloads or credentials are persisted.
export interface Operation { key: string; path: string; body: object; state: 'pending' | 'uncertain' }
let scope = '', rows: Operation[] = [];
const subscribers = new Set<() => void>();
const emit = () => { for (const subscriber of subscribers) subscriber(); };
export const subscribeOperations = (fn: () => void) => { subscribers.add(fn); return () => { subscribers.delete(fn); }; };
export const getOperations = () => rows;
export function setOperationScope(value: string) { if (scope !== value) { scope = value; rows = []; emit(); } }
export function startOperation(path: string, body: object): ((state: 'done' | 'uncertain') => void) | undefined {
  if (!scope || path.startsWith('/auth/')) return;
  if (rows.length) throw new Error('Review the pending or uncertain operation before making another change.');
  const generation = scope, operation: Operation = { key: crypto.randomUUID(), path, body, state: 'pending' };
  rows = [...rows, operation]; emit();
  return state => {
    if (scope !== generation) return;
    rows = state === 'done' ? rows.filter(row => row.key !== operation.key)
      : rows.map(row => row.key === operation.key ? { ...row, state: 'uncertain' } : row);
    emit();
  };
}
export function confirmOperation(key: string) { rows = rows.filter(row => row.key !== key); emit(); }
