import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthProvider';
import { App } from '../../app/App';

const assetId = '31f81203-9156-4be0-8488-e72fdc734301';
const loanId = '51f81203-9156-4be0-8488-e72fdc734301';
const asset = { id: assetId, assetCode: 'REAL-1', modelName: 'Camera', category: 'Media', available: true, serviceability: 'SERVICEABLE' };
const loan = { id: loanId, borrowRequestId: loanId, asset, checkedOutAt: '2026-11-24T03:00:00Z', dueAt: '2026-12-01T03:00:00Z', overdue: true };
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { data } : { error: { message: data } }), { status });
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });

it('TEST-F02-04 selects a physical Asset and posts its UUID through the complete request workflow', async () => {
  const otherId = '61f81203-9156-4be0-8488-e72fdc734301';
  const other = { ...asset, id: otherId, assetCode: 'OTHER-2' };
  window.history.replaceState(null, '', '/#/equipment');
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === '/api/v1/assets') return reply({ items: [asset, other] });
    if (path === `/api/v1/assets/${otherId}`) return reply(other);
    if (path === '/api/v1/borrow-requests' && init?.method === 'POST') return reply({ id: loanId, status: 'PENDING', createdAt: loan.checkedOutAt, asset: other }, 201);
    if (path === '/api/v1/me/borrow-requests') return reply({ items: [] });
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  const card = (await screen.findByText('OTHER-2')).closest('li');
  expect(card).not.toBeNull();
  fireEvent.click(within(card!).getByRole('link', { name: 'View Details' }));
  expect(await screen.findByRole('link', { name: 'Request equipment' })).toHaveAttribute('href', `#/equipment/${otherId}/request`);
  fireEvent.click(screen.getByRole('link', { name: 'Request equipment' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
  await waitFor(() => expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1));
  const writes = fetcher.mock.calls.filter(([, init]) => init?.method === 'POST');
  expect(String(writes[0][0])).toBe('/api/v1/borrow-requests');
  expect(JSON.parse(writes[0][1]?.body as string)).toEqual({ assetId: otherId });
  expect(fetcher.mock.calls.some(([path]) => String(path) === `/api/v1/assets/${otherId}`)).toBe(true);
});

it('loads selected UUID from the server and ignores forged request labels', async () => {
  window.history.replaceState(null, '', `/#request?assetId=${assetId}&assetCode=FORGED&modelName=FAKE`);
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/assets/${assetId}`) return reply(asset);
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
  expect(fetcher.mock.calls.some(([url]) => String(url) === `/api/v1/assets/${assetId}`)).toBe(true);
  expect(screen.getByText(/REAL-1/)).toBeVisible();
  expect(screen.queryByText(/FORGED|FAKE/)).not.toBeInTheDocument();
});

it('loads a direct own active-loan detail with server overdue and no return action', async () => {
  window.history.replaceState(null, '', `/#/my-loans/${loanId}`);
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/me/loans/${loanId}`) return reply(loan);
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  expect(await screen.findByText(/REAL-1/)).toBeVisible();
  expect(screen.getByText(/^overdue$/i)).toBeVisible();
  expect(document.querySelector(`time[datetime="${loan.dueAt}"]`)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /return/i })).not.toBeInTheDocument();
  expect(fetcher.mock.calls.some(([url]) => String(url) === `/api/v1/me/loans/${loanId}`)).toBe(true);
});

it('keeps duplicate pending rejection visible without reporting success', async () => {
  window.history.replaceState(null, '', `/#/equipment/${assetId}/request`);
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/assets/${assetId}`) return reply(asset);
    if (path.endsWith('/borrow-requests') && init?.method === 'POST') return reply('You already have a pending request for this asset.', 409);
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('already have a pending request');
  expect(screen.queryByText(/Request saved/)).not.toBeInTheDocument();
  const writes = fetcher.mock.calls.filter(([, init]) => init?.method === 'POST');
  expect(writes).toHaveLength(1);
  expect(JSON.parse(writes[0][1]?.body as string)).toEqual({ assetId });
});

it('retains an applied catalog filter and refetches it after re-entry', async () => {
  window.history.replaceState(null, '', '/#/equipment');
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path.startsWith('/api/v1/assets')) return reply({ items: [asset] });
    if (path === '/api/v1/me/borrow-requests') return reply({ items: [] });
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  const query = await screen.findByRole('searchbox');
  fireEvent.change(query, { target: { value: 'Camera' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(fetcher.mock.calls.filter(([url]) => String(url) === '/api/v1/assets?q=Camera')).toHaveLength(1));
  fireEvent.click(screen.getByRole('link', { name: 'My Requests' }));
  await screen.findByText('No requests yet.');
  fireEvent.click(screen.getByRole('link', { name: /^Equipment$/ }));
  await waitFor(() => expect(fetcher.mock.calls.filter(([url]) => String(url) === '/api/v1/assets?q=Camera')).toHaveLength(2));
  expect(screen.getByRole('searchbox')).toHaveValue('Camera');
});

it('renders history in server order with identifiers and nullable return actor', async () => {
  window.history.replaceState(null, '', '/#/history');
  const records = [
    { id: 'loan-new', borrowRequestId: 'request-new', asset, checkedOutAt: loan.checkedOutAt, dueAt: loan.dueAt, returnedAt: '2026-12-03T03:00:00Z', returnedLate: true, checkedOutBy: { id: 'checkout-id', displayName: 'Checkout actor' }, returnedBy: null },
    { id: 'loan-old', borrowRequestId: 'request-old', asset, checkedOutAt: loan.checkedOutAt, dueAt: loan.dueAt, returnedAt: '2026-12-02T03:00:00Z', returnedLate: true, checkedOutBy: { id: 'checkout-id', displayName: 'Checkout actor' }, returnedBy: { id: 'return-id', displayName: 'Return actor' } }
  ];
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === '/api/v1/me/loan-history') return reply({ items: records });
    throw new Error(`Unexpected path ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  const table = await screen.findByRole('table', { name: 'Completed History' });
  const rows = within(table).getAllByRole('row');
  expect(rows[1]).toHaveTextContent('loan-new');
  expect(rows[1]).toHaveTextContent('request-new');
  expect(rows[1]).toHaveTextContent(assetId);
  expect(rows[1]).toHaveTextContent('Checkout actor');
  expect(within(rows[1]).getByText('Checkout Custodian ID').nextElementSibling).toHaveTextContent('checkout-id');
  expect(rows[1]).toHaveTextContent('Return Custodian not recorded');
  expect(rows[2]).toHaveTextContent('loan-old');
  expect(rows[2]).toHaveTextContent('Return actor');
  expect(within(rows[2]).getByText('Return Custodian ID').nextElementSibling).toHaveTextContent('return-id');
  fireEvent.click(within(rows[1]).getByText('Record identifiers'));
  expect(within(rows[1]).getByText('Loan ID').nextElementSibling).toHaveTextContent('loan-new');
  expect(within(rows[1]).getByText(assetId)).toBeVisible();
});

it('offers an explicit retry when the selected equipment detail read fails', async () => {
  window.history.replaceState(null, '', `/#/equipment/${assetId}`);
  let detailReads = 0;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/assets/${assetId}`) { detailReads++; return detailReads === 1 ? reply('Detail unavailable', 500) : reply(asset); }
    if (path === '/api/v1/assets') return reply({ items: [] });
    throw new Error(`Unexpected path ${path}`);
  }));
  render(<AuthProvider><App /></AuthProvider>);
  expect(await screen.findByRole('alert')).toHaveTextContent('Detail unavailable');
  fireEvent.click(screen.getByRole('button', { name: /retry.*detail/i }));
  await waitFor(() => expect(detailReads).toBe(2));
  expect(await screen.findByRole('link', { name: 'Request equipment' })).toHaveAttribute('href', `#/equipment/${assetId}/request`);
});

it('discards a delayed request detail when navigating to a newer detail', async () => {
  const nextId = '61f81203-9156-4be0-8488-e72fdc734301';
  window.history.replaceState(null, '', `/#/my-requests/${loanId}`);
  let finish!: (response: Response) => void;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/me/borrow-requests/${loanId}`) return new Promise<Response>(resolve => { finish = resolve; });
    if (path === `/api/v1/me/borrow-requests/${nextId}`) return reply({ id: nextId, status: 'PENDING', createdAt: loan.checkedOutAt, asset: { ...asset, assetCode: 'NEW' } });
    throw new Error(`Unexpected path ${path}`);
  }));
  render(<AuthProvider><App /></AuthProvider>);
  await waitFor(() => expect(finish).toBeDefined());
  await act(async () => { window.location.hash = `/my-requests/${nextId}`; window.dispatchEvent(new HashChangeEvent('hashchange')); });
  expect(await screen.findByText(/NEW/)).toBeVisible();
  await act(async () => finish(reply({ id: loanId, status: 'PENDING', createdAt: loan.checkedOutAt, asset: { ...asset, assetCode: 'OLD' } })));
  expect(screen.queryByText(/OLD/)).not.toBeInTheDocument();
  expect(screen.getByText(/NEW/)).toBeVisible();
});

it.each(['my-requests', 'my-loans'])('offers retry and a safe list return after %s detail is unavailable', async task => {
  window.history.replaceState(null, '', `/#/${task}/${loanId}`);
  let reads = 0;
  const endpoint = task === 'my-requests' ? 'borrow-requests' : 'loans';
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/me/${endpoint}/${loanId}`) { reads++; return reads === 1 ? reply('Resource not found.', 404) : reply(task === 'my-requests' ? { id: loanId, status: 'PENDING', createdAt: loan.checkedOutAt, asset } : loan); }
    throw new Error(`Unexpected path ${path}`);
  }));
  render(<AuthProvider><App /></AuthProvider>);
  expect(await screen.findByRole('alert')).toHaveTextContent('Resource not found.');
  expect(screen.getByRole('link', { name: task === 'my-requests' ? 'Back to My Requests' : 'Back to My Loans' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/REAL-1/)).toBeVisible();
  expect(reads).toBe(2);
});

it('discards a delayed equipment detail after navigation to another UUID', async () => {
  const nextId = '61f81203-9156-4be0-8488-e72fdc734301';
  window.history.replaceState(null, '', `/#/equipment/${assetId}`);
  let finish!: (response: Response) => void;
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'b', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/assets/${assetId}`) return new Promise<Response>(resolve => { finish = resolve; });
    if (path === `/api/v1/assets/${nextId}`) return reply({ ...asset, id: nextId, assetCode: 'NEW-UNIT' });
    throw new Error(`Unexpected path ${path}`);
  }));
  render(<AuthProvider><App /></AuthProvider>);
  await waitFor(() => expect(finish).toBeDefined());
  await act(async () => { window.location.hash = `/equipment/${nextId}`; window.dispatchEvent(new HashChangeEvent('hashchange')); });
  expect(await screen.findByText('NEW-UNIT')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Request equipment' })).toHaveAttribute('href', `#/equipment/${nextId}/request`);
  await act(async () => finish(reply(asset)));
  expect(screen.queryByText('REAL-1')).not.toBeInTheDocument();
});
