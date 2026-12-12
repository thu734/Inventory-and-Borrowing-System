import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthProvider';
import { App } from './App';
vi.mock('../features/custodian/CustodianWorkspace', () => ({ CustodianWorkspace: (props: { onCheckout?: () => void; onReturned?: () => void; onInventoryChanged?: () => void }) => <><button onClick={props.onCheckout}>Confirmed checkout</button><button onClick={props.onReturned}>Confirmed return</button><button onClick={props.onInventoryChanged}>Confirmed inventory</button></> }));
const zero = { totalAssets: 0, availableAssets: 0, activeLoans: 0, overdueLoans: 0, byCategory: [], byServiceability: { SERVICEABLE: 0, MAINTENANCE: 0, RETIRED: 0 } };
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { data } : { error: { message: 'denied' } }), { status });
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });
async function route(path: string) { await act(async () => { window.location.hash = path; window.dispatchEvent(new HashChangeEvent('hashchange')); }); }
function start(role = 'CUSTODIAN', anonymous = false) {
  window.history.replaceState(null, '', '/#/reports');
  const fetcher = vi.fn(async (input: RequestInfo | URL) => String(input).endsWith('/auth/me')
    ? reply({ user: { id: role, role, displayName: 'User' }, csrfToken: 'csrf' }, anonymous ? 401 : 200)
    : reply(String(input).endsWith('/reports/inventory') ? zero : { items: [] }));
  vi.stubGlobal('fetch', fetcher); render(<AuthProvider><App /></AuthProvider>); return fetcher;
}
it.each(['BORROWER', 'anonymous'])('does not expose Reports or issue report reads for %s', async role => {
  const fetcher = start(role === 'anonymous' ? 'CUSTODIAN' : role, role === 'anonymous');
  await screen.findByRole('heading', { name: role === 'anonymous' ? 'Sign in' : 'Forbidden', level: 1 });
  expect(screen.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument();
  expect(fetcher.mock.calls.some(([url]) => String(url).endsWith('/reports/inventory'))).toBe(false);
});
it('supports direct entry, heading focus, title and current navigation', async () => {
  start(); await screen.findByText('No categories.');
  expect(screen.getByRole('heading', { name: 'Reports', level: 1 })).toHaveFocus();
  expect(document.title).toBe('Reports · BorrowBase');
  expect(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Reports', current: 'page' })).toBeVisible();
});
it.each(['Confirmed checkout', 'Confirmed return', 'Confirmed inventory'])('defers hidden report reads after %s and fetches on re-entry', async label => {
  const fetcher = start(); await screen.findByText('No categories.');
  await route('/requests');
  fireEvent.click(await screen.findByRole('button', { name: label }));
  const reads = () => fetcher.mock.calls.filter(([url]) => String(url).endsWith('/reports/inventory')).length;
  expect(reads()).toBe(1);
  await route('/reports');
  await waitFor(() => expect(reads()).toBe(2));
  expect(await screen.findByText('No categories.')).toBeVisible();
});
it('invalidates the active report when a mounted background write completes without redirecting', async () => {
  const fetcher = start(); await screen.findByText('No categories.');
  await route('/requests'); await screen.findByRole('button', { name: 'Confirmed checkout' });
  await route('/reports'); await screen.findByText('No categories.');
  const before = fetcher.mock.calls.filter(([url]) => String(url).endsWith('/reports/inventory')).length;
  fetcher.mockImplementation(async input => reply(String(input).endsWith('/reports/inventory') ? { ...zero, totalAssets: 1 } : { items: [] }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirmed checkout', hidden: true }));
  await waitFor(() => expect(fetcher.mock.calls.filter(([url]) => String(url).endsWith('/reports/inventory'))).toHaveLength(before + 1));
  await waitFor(() => expect(document.querySelector('[data-report-value="totalAssets"]')?.textContent).toBe('1'));
  expect(window.location.hash).toBe('#/reports');
});
it('returns to login after an expired report session without retaining protected totals', async () => {
  const fetcher = start(); await screen.findByText('No categories.');
  fetcher.mockImplementation(async () => reply(null, 401));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh Reports' }));
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
  expect(document.querySelector('[data-report-value]')).toBeNull();
});
it('ignores a delayed report response after sign-out', async () => {
  window.history.replaceState(null, '', '/#/reports');
  let finish!: (value: Response) => void;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).endsWith('/reports/inventory')) return new Promise<Response>(resolve => { finish = resolve; });
    if (String(input).endsWith('/auth/logout')) return new Response(null, { status: 204 });
    return reply({ user: { id: 'c', role: 'CUSTODIAN', displayName: 'User' }, csrfToken: 'csrf' });
  }));
  render(<AuthProvider><App /></AuthProvider>);
  await screen.findByText('Loading report…');
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await screen.findByRole('heading', { name: 'Sign in' });
  await act(async () => finish(reply(zero)));
  expect(document.querySelector('[data-report-value]')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
