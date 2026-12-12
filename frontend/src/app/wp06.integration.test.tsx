import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthProvider';
import { App } from './App';

vi.mock('../features/custodian/CustodianWorkspace', () => ({ CustodianWorkspace: (props: { task?: string; detailId?: string; inventoryPage?: { kind: string; id?: string } }) => <output data-testid="custodian-route">{JSON.stringify(props)}</output> }));
const id = '31f81203-9156-4be0-8488-e72fdc734301';
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });
function login(role: 'CUSTODIAN' | 'BORROWER') {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { user: { id: 'u', displayName: 'User', role }, csrfToken: 'csrf' } }), { status: 200 })));
}
it('passes a direct inventory edit route to the mounted Custodian workspace', async () => {
  login('CUSTODIAN'); window.history.replaceState(null, '', `/#/inventory/assets/${id}/edit`);
  render(<AuthProvider><App /></AuthProvider>);
  expect(await screen.findByTestId('custodian-route')).toHaveTextContent(`"kind":"asset-edit","id":"${id}"`);
  await act(async () => { window.location.hash = `/loans/${id}`; window.dispatchEvent(new HashChangeEvent('hashchange')); });
  expect(JSON.parse(screen.getByTestId('custodian-route').textContent ?? '{}')).toMatchObject({ task: 'loans', detailId: id });
});
it('prevents Borrowers from entering a Custodian inventory form', async () => {
  login('BORROWER'); window.history.replaceState(null, '', '/#/inventory/models/new');
  render(<AuthProvider><App /></AuthProvider>);
  expect(await screen.findByText('Access restricted')).toBeVisible();
  expect(screen.queryByTestId('custodian-route')).not.toBeInTheDocument();
});
