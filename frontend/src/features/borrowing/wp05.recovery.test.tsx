import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthProvider';
import { App } from '../../app/App';

const id = '31f81203-9156-4be0-8488-e72fdc734301';
const requestId = '51f81203-9156-4be0-8488-e72fdc734301';
const asset = { id, assetCode: 'REC-1', modelName: 'Camera', category: 'Media', available: true, serviceability: 'SERVICEABLE' };
const record = { id: requestId, asset, status: 'PENDING', createdAt: '2026-11-24T03:00:00Z', cancelledAt: null };
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { data } : { error: { message: data } }), { status });
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });
async function route(path: string) { await act(async () => { window.location.hash = path; window.dispatchEvent(new HashChangeEvent('hashchange')); }); }
function start(mode: 'saved' | 'uncertain' | 'dialog') {
  window.history.replaceState(null, '', mode === 'dialog' ? '/#/my-requests' : `/#/equipment/${id}/request`);
  let status = 'PENDING', writes = 0;
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/assets/${id}`) return reply(asset);
    if (path === '/api/v1/borrow-requests' && init?.method === 'POST') { writes++; if (mode === 'uncertain') throw new TypeError('offline'); return reply(record, 201); }
    if (path === '/api/v1/me/borrow-requests') return reply({ items: [{ ...record, status }] });
    if (path === `/api/v1/me/borrow-requests/${requestId}`) return reply({ ...record, status });
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  return { setStatus: (value: string) => { status = value; }, writes: () => writes };
}

it.each(['CANCELLED', 'FULFILLED'])('allows an eligible new request after the previously saved request becomes %s', async status => {
  const app = start('saved');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
  await screen.findByText('Request saved — PENDING');
  app.setStatus(status);
  await route('/my-requests');
  await screen.findByText(status);
  await route(`/equipment/${id}/request`);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
  expect(app.writes()).toBe(1);
});

it('reconciles an uncertain create into the saved review without a second POST', async () => {
  const app = start('uncertain');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
  await screen.findByText(/outcome could not be confirmed/i);
  fireEvent.click(screen.getByRole('button', { name: 'Check saved outcome' }));
  expect(await screen.findByText('Request saved — PENDING')).toBeVisible();
  expect(app.writes()).toBe(1);
});

it('focuses Keep, traps Tab and restores the trigger on Escape', async () => {
  start('dialog');
  const user = userEvent.setup();
  const trigger = await screen.findByRole('button', { name: 'Cancel request' });
  await user.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Cancel request for REC-1?' });
  const keep = within(dialog).getByRole('button', { name: 'Keep request' });
  const confirm = within(dialog).getByRole('button', { name: 'Confirm cancellation' });
  expect(keep).toHaveFocus();
  await user.tab({ shift: true }); expect(confirm).toHaveFocus();
  await user.tab(); expect(keep).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancel request' })).toHaveFocus();
});

it('isolates navigation while the cancellation dialog is open and restores it on close', async () => {
  start('dialog');
  const user = userEvent.setup();
  const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
  await user.click(await screen.findByRole('button', { name: 'Cancel request' }));
  const dialog = screen.getByRole('dialog');
  expect(nav.closest('[inert]')).not.toBeNull();
  expect(dialog.closest('[inert]')).toBeNull();
  await user.keyboard('{Escape}');
  expect(nav.closest('[inert]')).toBeNull();
});

it('does not restore a stale pending record after confirmed cancellation', async () => {
  window.history.replaceState(null, '', '/#/my-requests');
  let finishCancel!: (response: Response) => void, finishOldRead!: (response: Response) => void;
  let reads = 0;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/me/borrow-requests/${requestId}/cancel` && init?.method === 'POST') return new Promise<Response>(resolve => { finishCancel = resolve; });
    if (path === '/api/v1/me/borrow-requests') { reads++; if (reads === 2) return new Promise<Response>(resolve => { finishOldRead = resolve; }); return reply({ items: [reads > 2 ? { ...record, status: 'CANCELLED' } : record] }); }
    if (path === '/api/v1/me/loans') return reply({ items: [] });
    throw new Error(`Unexpected path ${path}`);
  }));
  render(<AuthProvider><App /></AuthProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel request' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  await route('/my-loans');
  await screen.findByText('No active Loans.');
  await route('/my-requests');
  await waitFor(() => expect(finishOldRead).toBeDefined());
  await act(async () => finishCancel(reply({ ...record, status: 'CANCELLED' })));
  expect(await screen.findByText('CANCELLED')).toBeVisible();
  await act(async () => finishOldRead(reply({ items: [record] })));
  expect(screen.getByText('CANCELLED')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Cancel request' })).not.toBeInTheDocument();
});

it('re-enters the mounted request list with the confirmed creation and does not reserve the catalog', async () => {
  window.history.replaceState(null, '', '/#/my-requests');
  let created = false;
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === '/api/v1/me/borrow-requests') return reply({ items: created ? [record] : [] });
    if (path === `/api/v1/assets/${id}`) return reply(asset);
    if (path === '/api/v1/borrow-requests' && init?.method === 'POST') { created = true; return reply(record, 201); }
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  await screen.findByText('No requests yet.');
  await route(`/equipment/${id}/request`);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
  await screen.findByText('Request saved — PENDING');
  await route('/my-requests');
  expect(await screen.findByRole('button', { name: /REC-1/ })).toBeVisible();
  expect(fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/me/borrow-requests')).toHaveLength(2);
  expect(fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/assets')).toHaveLength(0);
});

it('keeps focus inside the dialog while cancellation is pending', async () => {
  window.history.replaceState(null, '', '/#/my-requests');
  let finish!: (response: Response) => void;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === '/api/v1/me/borrow-requests') return reply({ items: [record] });
    if (path.endsWith('/cancel') && init?.method === 'POST') return new Promise<Response>(resolve => { finish = resolve; });
    throw new Error(`Unexpected path ${path}`);
  }));
  render(<AuthProvider><App /></AuthProvider>);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Cancel request' }));
  await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toContainElement(document.activeElement as HTMLElement);
  await user.tab();
  expect(dialog).toContainElement(document.activeElement as HTMLElement);
  await user.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBeVisible();
  await act(async () => finish(reply({ ...record, status: 'CANCELLED' })));
});
