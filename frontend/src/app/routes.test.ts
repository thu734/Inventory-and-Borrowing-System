import { describe, expect, it } from 'vitest';
import { parseRoute } from './routes';
const id = '31f81203-9156-4be0-8488-e72fdc734301';
describe('UI-02 central hash route contract', () => {
  it.each([['', '/equipment'], ['#history', '/history'], ['#requests', '/my-requests'], [`#loans/${id}`, `/my-loans/${id}`], [`#request?assetId=${id}&modelName=untrusted`, `/equipment/${id}/request`], ['#/inventory', '/inventory/assets']])('normalizes %s without role-dependent reinterpretation', (input, expected) => expect(parseRoute(input).path).toBe(expected));
  it.each(['#requests', '#loans', `#request?assetId=${id}`])('keeps legacy own-record routes Borrower-only: %s', input => expect(parseRoute(input).role).toBe('BORROWER'));
  it.each(['#/requests', '#/loans', '#/inventory/assets', '#/reports'])('guards Custodian task %s', input => expect(parseRoute(input).role).toBe('CUSTODIAN'));
  it.each([
    ['#/inventory/assets', { kind: 'assets' }], ['#/inventory/models', { kind: 'models' }],
    ['#/inventory/assets/new', { kind: 'asset-new' }], ['#/inventory/models/new', { kind: 'model-new' }],
    [`#/inventory/assets/${id}/edit`, { kind: 'asset-edit', id }], [`#/inventory/models/${id}/edit`, { kind: 'model-edit', id }]
  ])('parses Custodian inventory route %s', (path, inventoryPage) => expect(parseRoute(path)).toMatchObject({ state: 'page', role: 'CUSTODIAN', task: 'inventory', inventoryPage }));
  it('allows Custodian Loan detail', () => expect(parseRoute(`#/loans/${id}`)).toMatchObject({ state: 'page', task: 'loans', id, role: 'CUSTODIAN' }));
  it.each(['#/%ZZ', '#//evil.example', '#/equipment/not-a-uuid', '#request?assetId=bad', '#/loans/unavailable-detail', '#/history/extra', '#/equipment/../../reports', '#/equipment/%2f'])('rejects invalid/unsupported routes without API requests: %s', input => expect(parseRoute(input).state).toBe('not-found'));
});
