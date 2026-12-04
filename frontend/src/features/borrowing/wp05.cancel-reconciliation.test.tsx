import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthProvider';
import { App } from '../../app/App';
import { getOperations } from '../../app/operations';

const id = '51f81203-9156-4be0-8488-e72fdc734301';
const asset = { id: '31f81203-9156-4be0-8488-e72fdc734301', assetCode: 'CANCEL-1', modelName: 'Camera', category: 'Media' };
const pending = { id, asset, status: 'PENDING', createdAt: '2026-11-24T03:00:00Z', cancelledAt: null };
const cancelled = { ...pending, status: 'CANCELLED', cancelledAt: '2026-12-01T03:00:00Z' };
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { data } : { error: { message: data } }), { status });
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });
async function route(path: string) { await act(async () => { window.location.hash = path; window.dispatchEvent(new HashChangeEvent('hashchange')); }); }

it.each(['list', 'detail'])('reconciles a committed uncertain cancellation and rejects older pending reads in %s', async view => {
  const path = view === 'list' ? '/my-requests' : `/my-requests/${id}`;
  window.history.replaceState(null, '', `/#${path}`);
  let writes = 0, reads = 0, holdOld = false;
  let finishOld!: (response: Response) => void;
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (url === `/api/v1/me/borrow-requests/${id}/cancel` && init?.method === 'POST') { writes++; throw new TypeError('response lost after commit'); }
    if (url === '/api/v1/me/loans') return reply({ items: [] });
    if (url === '/api/v1/me/borrow-requests' && view === 'list') {
      reads++; if (holdOld) { holdOld = false; return new Promise<Response>(resolve => { finishOld = resolve; }); }
      return reply({ items: [reads === 1 ? pending : cancelled] });
    }
    if (url === `/api/v1/me/borrow-requests/${id}`) {
      if (view === 'detail') { reads++; if (holdOld) { holdOld = false; return new Promise<Response>(resolve => { finishOld = resolve; }); } return reply(reads === 1 ? pending : cancelled); }
      return reply(cancelled);
    }
    throw new Error(`Unexpected route ${url}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel request' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  expect(await screen.findByRole('button', { name: 'Check saved outcome' })).toBeVisible();
  await route('/my-loans'); await screen.findByText('No active Loans.');
  holdOld = true; await route(path);
  await waitFor(() => expect(finishOld).toBeDefined());
  fireEvent.click(screen.getByRole('button', { name: 'Check saved outcome' }));
  expect(await screen.findByText('CANCELLED')).toBeVisible();
  expect(getOperations()).toEqual([]);
  await act(async () => finishOld(reply(view === 'list' ? { items: [pending] } : pending)));
  expect(screen.getByText('CANCELLED')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Cancel request' })).not.toBeInTheDocument();
  expect(writes).toBe(1);
});

it.each(['pending', 'error', 'wrong-id'])('keeps a cancellation uncertain after an inconclusive %s reconciliation', async result => {
  window.history.replaceState(null, '', '/#/my-requests');
  let writes = 0;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (url === '/api/v1/me/borrow-requests') return reply({ items: [pending] });
    if (url.endsWith('/cancel') && init?.method === 'POST') { writes++; throw new TypeError('offline'); }
    if (url === `/api/v1/me/borrow-requests/${id}`) return result === 'error' ? reply('Read failed', 500) : reply(result === 'wrong-id' ? { ...cancelled, id: 'different' } : pending);
    throw new Error(`Unexpected route ${url}`);
  }));
  render(<AuthProvider><App /></AuthProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel request' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Check saved outcome' }));
  expect(await screen.findByText(result === 'error' ? /outcome could not be checked/i : /outcome is still uncertain/i)).toBeVisible();
  expect(getOperations()).toHaveLength(1);
  expect(getOperations()[0].state).toBe('uncertain');
  expect(writes).toBe(1);
});
