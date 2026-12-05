import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthProvider';
import { App } from './App';
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(status < 400 ? { data } : { error: { message: data } }), { status });
const asset = { id: '31f81203-9156-4be0-8488-e72fdc734301', assetCode: 'SHELL-UNIT', modelName: 'Lab board', category: 'Embedded', serviceability: 'SERVICEABLE', available: true };
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });
function start(role = 'BORROWER', hash = '', anonymous = false) {
  window.history.replaceState(null, '', `/${hash}`);
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path.endsWith('/auth/me') && anonymous) return reply('Sign in', 401);
    if (path.endsWith('/auth/me')) return reply({ user: { id: role, displayName: 'Real User', role }, csrfToken: 'csrf' });
    if (path.endsWith('/auth/logout')) return new Response(null, { status: 204 });
    if (path === `/api/v1/assets/${asset.id}`) return reply(asset);
    if (path.includes('/assets')) return reply({ items: [asset] });
    if (!init?.body) return reply({ items: [] });
    return reply('Unexpected write', 400);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  return fetcher;
}
async function navigate(name: string) {
  fireEvent.click(within(await screen.findByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name }));
  await waitFor(() => expect(document.title).toBe(`${name} · BorrowBase`));
}
describe('L-01 / UI-01, UI-02, UI-07 shared shell', () => {
  it('renders exactly the Borrower task links and one task context; keeps filters on return', async () => {
    const fetcher = start();
    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getAllByRole('link').map(a => a.textContent)).toEqual(['Equipment', 'My Requests', 'My Loans', 'History']);
    await screen.findByText('SHELL-UNIT');
    const catalogReads = () => fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/assets').length;
    const initialReads = catalogReads();
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'saved filter' } });
    await navigate('My Requests');
    expect(catalogReads()).toBe(initialReads);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(await screen.findByText('No requests yet.')).toBeVisible();
    await navigate('Equipment');
    await waitFor(() => expect(catalogReads()).toBe(initialReads + 1));
    expect(screen.getByRole('searchbox')).toHaveValue('saved filter');
    expect(screen.getByRole('link', { name: 'Equipment', current: 'page' })).toBeVisible();
  });
  it('separates Custodian Requests and Loans; exposes Reports without reading it while inactive', async () => {
    const fetcher = start('CUSTODIAN');
    await navigate('Requests');
    expect(await screen.findByRole('heading', { name: 'Borrowing Requests' })).toBeVisible();
    await screen.findByText('No pending requests.');
    const requestReads = () => fetcher.mock.calls.filter(([path]) => String(path).startsWith('/api/v1/custodian/borrow-requests')).length;
    const loanReads = () => fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/custodian/loans').length;
    expect(requestReads()).toBe(1);
    expect(loanReads()).toBe(0);
    expect(screen.queryByRole('heading', { name: 'Active Loans' })).not.toBeInTheDocument();
    await navigate('Loans');
    expect(await screen.findByRole('heading', { name: 'Active Loans' })).toBeVisible();
    await screen.findByText('No active Loans.');
    expect(requestReads()).toBe(1);
    expect(loanReads()).toBe(1);
    expect(screen.queryByRole('heading', { name: 'Borrowing Requests' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name: 'Reports' })).toBeVisible();
    expect(fetcher.mock.calls.some(([path]) => String(path).includes('/reports/inventory'))).toBe(false);
    expect(screen.queryByText('Total Assets')).not.toBeInTheDocument();
  });
  it('normalizes legacy own-record links without granting Custodian access', async () => {
    const fetcher = start('CUSTODIAN', '#requests');
    expect(await screen.findByRole('heading', { name: 'Forbidden' })).toBeVisible();
    expect(window.location.hash).toBe('#/my-requests');
    expect(fetcher.mock.calls.some(([url]) => String(url).includes('/me/borrow-requests'))).toBe(false);
  });
  it('shows useful unknown routes and prevents skip link from altering the hash', async () => {
    start('BORROWER', '#/missing');
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeVisible();
    fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
    expect(window.location.hash).toBe('#/missing');
    expect(screen.getByRole('main')).toHaveFocus();
  });
  it('reacts to history navigation and focuses the task heading', async () => {
    start('BORROWER', '#/my-loans');
    expect(await screen.findByRole('heading', { name: 'My Loans', level: 1 })).toHaveFocus();
    await act(async () => { window.history.pushState(null, '', '#/history'); window.dispatchEvent(new PopStateEvent('popstate')); });
    expect(await screen.findByRole('heading', { name: 'History', level: 1 })).toHaveFocus();
  });
});

describe('UI-07 / B-10 shell mutation recovery', () => {
  it('keeps a pending request across navigation, blocks logout and sends one write', async () => {
    const fetcher = start('BORROWER', `#/equipment/${asset.id}/request`);
    const original = fetcher.getMockImplementation()!;
    let finish!: (value: Response) => void;
    fetcher.mockImplementation((input, init) => String(input) === '/api/v1/borrow-requests' && init?.body
      ? new Promise<Response>(resolve => { finish = resolve; }) : original(input, init));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    await navigate('My Loans');
    expect(screen.getByRole('status', { name: 'Change in progress' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeDisabled();
    await act(async () => { window.location.hash = `/equipment/${asset.id}/request`; });
    expect(await screen.findByRole('button', { name: 'Submitting…' })).toBeDisabled();
    await navigate('History');
    await act(async () => finish(reply({ id: 'saved', asset, status: 'PENDING' }, 201)));
    expect(window.location.hash).toBe('#/history');
    expect(screen.getByRole('heading', { name: 'History', level: 1 })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled();
    expect(fetcher.mock.calls.filter(([path, init]) => String(path) === '/api/v1/borrow-requests' && init?.body)).toHaveLength(1);
  });
  it('retains an uncertain write after leaving and re-entering its task, without retry', async () => {
    const fetcher = start('BORROWER', `#/equipment/${asset.id}/request`);
    const original = fetcher.getMockImplementation()!;
    fetcher.mockImplementation((input, init) => String(input) === '/api/v1/borrow-requests' && init?.body
      ? Promise.reject(new TypeError('lost response')) : original(input, init));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    expect(await screen.findByRole('alert', { name: 'Outcome needs review' })).toBeVisible();
    await navigate('Equipment');
    fireEvent.click(await screen.findByRole('button', { name: 'Request SHELL-UNIT' }));
    await waitFor(() => expect(window.location.hash).toBe(`#/equipment/${asset.id}/request`));
    expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled();
    expect(screen.getByRole('alert', { name: 'Outcome needs review' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Check saved outcome' }));
    expect(await screen.findByText(/outcome is still uncertain/)).toBeVisible();
    expect(fetcher.mock.calls.filter(([path, init]) => String(path) === '/api/v1/borrow-requests' && init?.body)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(screen.queryByText('Outcome needs review')).not.toBeInTheDocument();
  });
  it('revalidates an expired session after reconciliation and clears protected content', async () => {
    const fetcher = start('BORROWER', `#/equipment/${asset.id}/request`);
    const original = fetcher.getMockImplementation()!;
    let expired = false;
    fetcher.mockImplementation((input, init) => {
      const path = String(input);
      if (path === '/api/v1/borrow-requests' && init?.body) return Promise.reject(new TypeError('lost response'));
      if (path === '/api/v1/me/borrow-requests') {
        expired = true;
        return Promise.resolve(reply('Session expired', 401));
      }
      if (path.endsWith('/auth/me') && expired) return Promise.resolve(reply('Session expired', 401));
      return original(input, init);
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit request' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Check saved outcome' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Request equipment' })).not.toBeInTheDocument();
  });
  it('requires authoritative availability before allowing a request after direct entry', async () => {
    const fetcher = start('BORROWER', `#/equipment/${asset.id}/request`);
    const original = fetcher.getMockImplementation()!;
    let finish!: (value: Response) => void;
    fetcher.mockImplementation((input, init) => String(input) === `/api/v1/assets/${asset.id}`
      ? new Promise<Response>(resolve => { finish = resolve; }) : original(input, init));
    expect(await screen.findByRole('button', { name: 'Submit request' })).toBeDisabled();
    await act(async () => finish(reply({ ...asset, available: false })));
    expect(await screen.findByText(/equipment is currently unavailable/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Submit request' })).toBeDisabled();
    expect(fetcher.mock.calls.filter(([, init]) => init?.body)).toHaveLength(0);
  });
});

describe('UI-02 authentication route handoff', () => {
  it.each([['#/my-loans', 'My Loans'], ['#/requests', 'Equipment']])('retains only a permitted intended destination after login (%s)', async (hash, title) => {
    const fetcher = start('BORROWER', hash, true);
    const original = fetcher.getMockImplementation()!;
    let loggedIn = false;
    fetcher.mockImplementation(async (input, init) => {
      if (String(input).endsWith('/auth/me') && !loggedIn) return reply('Sign in', 401);
      if (String(input).endsWith('/auth/login')) { loggedIn = true; return reply({ user: { id: 'BORROWER', displayName: 'Real User', role: 'BORROWER' }, csrfToken: 'csrf' }); }
      return original(input, init);
    });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'borrower@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'fixture-password' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Sign in' }).closest('form')!);
    expect(await screen.findByRole('heading', { name: title, level: 1 })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Forbidden' })).not.toBeInTheDocument();
  });
});


it('UI-07 keeps an inventory form draft across task navigation and revalidates reference reads', async () => {
  const fetcher = start('CUSTODIAN', '#/inventory/assets');
  const name = await screen.findByLabelText('Model name');
  fireEvent.change(name, { target: { value: 'Retained model draft' } });
  await navigate('Equipment');
  expect(screen.getByLabelText('Model name')).not.toBeVisible();
  const before = fetcher.mock.calls.filter(([path]) => String(path).endsWith('/equipment-models')).length;
  await navigate('Inventory');
  expect(screen.getByLabelText('Model name')).toHaveValue('Retained model draft');
  await waitFor(() => expect(fetcher.mock.calls.filter(([path]) => String(path).endsWith('/equipment-models')).length).toBeGreaterThan(before));
  expect(fetcher.mock.calls.filter(([, init]) => init?.body)).toHaveLength(0);
});

it('keeps read failures recoverable on the separate Custodian Loans task', async () => {
  const fetcher = start('CUSTODIAN', '#/loans');
  const original = fetcher.getMockImplementation()!;
  let unavailable = true;
  fetcher.mockImplementation((input, init) => String(input) === '/api/v1/custodian/loans' && unavailable
    ? Promise.resolve(reply('Loans temporarily unavailable', 500)) : original(input, init));
  expect(await screen.findByText('Loans temporarily unavailable')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Loans', level: 1 })).toBeVisible();
  unavailable = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No active Loans.')).toBeVisible();
  expect(fetcher.mock.calls.filter(([, init]) => init?.body)).toHaveLength(0);
});

it('does not refresh hidden Custodian history when leaving its task', async () => {
  const fetcher = start('CUSTODIAN', '#/history');
  await screen.findByText('No completed Loans.');
  const historyReads = () => fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/custodian/loan-history').length;
  const initialReads = historyReads();
  expect(initialReads).toBe(1);
  await navigate('Equipment');
  expect(historyReads()).toBe(initialReads);
  await navigate('History');
  await waitFor(() => expect(historyReads()).toBe(initialReads + 1));
});

it('does not refresh hidden Borrower history and fetches fresh data when returning', async () => {
  const fetcher = start('BORROWER', '#/history');
  await screen.findByText('No completed Loans.');
  const historyReads = () => fetcher.mock.calls.filter(([path]) => String(path) === '/api/v1/me/loan-history').length;
  const initialReads = historyReads();
  expect(initialReads).toBe(1);
  await navigate('Equipment');
  expect(historyReads()).toBe(initialReads);
  await navigate('History');
  await waitFor(() => expect(historyReads()).toBe(initialReads + 1));
});
