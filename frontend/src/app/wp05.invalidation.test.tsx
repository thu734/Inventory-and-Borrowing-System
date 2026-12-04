import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthProvider';
import { App } from './App';

vi.mock('../features/custodian/CustodianWorkspace', () => ({ CustodianWorkspace: (props: { onCheckout?: () => void; onReturned?: () => void; onInventoryChanged?: () => void }) => <section>
  <button onClick={props.onCheckout}>Confirmed checkout</button><button onClick={props.onReturned}>Confirmed return</button>
  <button onClick={props.onInventoryChanged}>Confirmed inventory</button><button>Unconfirmed write</button>
</section> }));
const reply = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 });
const asset = { id: '31f81203-9156-4be0-8488-e72fdc734301', assetCode: 'ORDER-1', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: true };
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });
async function route(path: string) { await act(async () => { window.location.hash = path; window.dispatchEvent(new HashChangeEvent('hashchange')); }); }

it.each(['Confirmed checkout', 'Confirmed return', 'Confirmed inventory'])('revalidates the mounted filtered catalog after %s', async label => {
  window.history.replaceState(null, '', '/#/equipment');
  let version = 0;
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'c', displayName: 'Custodian', role: 'CUSTODIAN' }, csrfToken: 'csrf' });
    if (path.startsWith('/api/v1/assets')) return reply({ items: [{ ...asset, available: version === 0 }] });
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  await screen.findByText('ORDER-1');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ORDER' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/assets?q=ORDER')).toHaveLength(1));
  await route('/requests');
  version = 1;
  fireEvent.click(await screen.findByRole('button', { name: label }));
  await route('/equipment');
  await waitFor(() => expect(fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/assets?q=ORDER')).toHaveLength(2));
  expect(await screen.findByText('Unavailable')).toBeVisible();
  expect(screen.getByRole('searchbox')).toHaveValue('ORDER');
});

it('does not trigger a catalog refresh on an unconfirmed callback-free action', async () => {
  window.history.replaceState(null, '', '/#/equipment');
  const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).endsWith('/auth/me')
    ? reply({ user: { id: 'c', displayName: 'Custodian', role: 'CUSTODIAN' }, csrfToken: 'csrf' }) : reply({ items: [asset] }));
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  await screen.findByText('ORDER-1');
  await route('/requests');
  const before = fetcher.mock.calls.filter(([path]) => String(path).startsWith('/api/v1/assets')).length;
  fireEvent.click(await screen.findByRole('button', { name: 'Unconfirmed write' }));
  expect(fetcher.mock.calls.filter(([path]) => String(path).startsWith('/api/v1/assets'))).toHaveLength(before);
});
