import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IntegratedFeatures as App } from '../../test/IntegratedFeatures';
import { ApiError } from '../../lib/api-client';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', async original => ({ ...await original<typeof import('../../lib/api-client')>(), request: mocks.request }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ session: { user: { id: 'c', displayName: 'Custodian', role: 'CUSTODIAN' }, csrfToken: 'csrf' }, loading: false, retry: vi.fn(), logout: vi.fn() }) }));
const asset = { id: 'asset', assetCode: 'TAG', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: true };
const pending = { id: 'request', borrower: { id: 'b', displayName: 'Borrower' }, status: 'PENDING', createdAt: '2026-11-28T00:00:00Z', fulfilledAt: null, asset };
const loan = { id: 'loan', borrowRequestId: 'request', borrower: pending.borrower, asset: { ...asset, available: false }, checkedOutAt: '2026-11-28T00:00:00Z', dueAt: '2026-12-05T00:00:00Z', overdue: false };
const filtered = '/assets?q=TAG&category=Media&available=true';
let available: boolean;
let failure: number | null;
let hold: ((value: { items: typeof asset[] }) => void) | undefined;
let holdNext: boolean;
let detail: ((value: typeof asset) => void) | undefined;
let created: boolean;
beforeEach(() => {
  available = true; failure = null; hold = undefined; detail = undefined; holdNext = false; created = false; mocks.request.mockReset();
  mocks.request.mockImplementation(async (path: string, options?: { body?: object }) => {
    if (path === '/assets' && options?.body) { if (failure !== null) throw new ApiError(failure, 'Mutation failed'); created = true; return asset; }
    if (path === '/assets/asset') return new Promise(resolve => { detail = resolve; });
    if (path === '/assets' || path === filtered) {
      if (holdNext && path === filtered) { holdNext = false; return new Promise(resolve => { hold = resolve; }); }
      return { items: [...(available ? [asset] : []), ...(created ? [{ ...asset, id: 'new', assetCode: 'TAG-NEW', modelName: 'New camera' }] : [])] };
    }
    if (path.startsWith('/custodian/borrow-requests') && !options?.body) return { items: [pending] };
    if (path === '/custodian/loans') return { items: [loan] };
    if (path === '/equipment-models') return { items: [{ id: 'model', name: 'Camera', category: 'Media', description: null }] };
    if (options?.body && (path.endsWith('/checkout') || path.endsWith('/return'))) {
      if (failure !== null) throw new ApiError(failure, 'Mutation failed');
      available = path.endsWith('/return');
      return path.endsWith('/checkout') ? { request: pending, loan } : loan;
    }
    throw new Error(`Unexpected route ${path}`);
  });
});
async function setup(initialAvailable = true) {
  available = initialAvailable;
  render(<App />);
  const catalog = screen.getByRole('region', { name: 'Equipment Catalog' });
  if (initialAvailable) await within(catalog).findByRole('heading', { name: 'Camera' });
  else await within(catalog).findByText('No equipment is currently listed.');
  fireEvent.change(within(catalog).getByRole('searchbox'), { target: { value: 'TAG' } });
  fireEvent.change(within(catalog).getByRole('textbox', { name: 'Category' }), { target: { value: 'Media' } });
  fireEvent.change(within(catalog).getByRole('combobox', { name: 'Availability' }), { target: { value: 'true' } });
  fireEvent.click(within(catalog).getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(mocks.request).toHaveBeenCalledWith(filtered));
  if (initialAvailable) await within(catalog).findByRole('heading', { name: 'Camera' });
  else await within(catalog).findByText('No equipment matches your filters.');
  return catalog;
}
const count = () => mocks.request.mock.calls.filter(([path]) => path === filtered).length;
async function checkout() { fireEvent.click(await screen.findByRole('button', { name: 'Checkout' })); fireEvent.click(screen.getByRole('button', { name: 'Confirm checkout' })); }
async function returnLoan() { fireEvent.click(await screen.findByRole('button', { name: 'Return' })); fireEvent.click(screen.getByRole('button', { name: 'Confirm return' })); }
async function createInventory() {
  fireEvent.click(screen.getByRole('button', { name: 'Manage Inventory' }));
  const inventory = screen.getByRole('region', { name: 'Inventory Administration' });
  const form = within(inventory).getByRole('form', { name: 'Register Asset' });
  await within(form).findByRole('option', { name: 'Camera (Media)' });
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Register Asset' })).toBeEnabled());
  fireEvent.change(within(form).getByLabelText('Equipment Model'), { target: { value: 'model' } });
  fireEvent.change(within(form).getByLabelText('Asset code'), { target: { value: 'NEW' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Register Asset' }));
}
describe('F08-04 mounted catalog refresh', () => {
  it('refreshes the same filtered catalog after confirmed checkout and ignores older reads', async () => {
    const catalog = await setup();
    holdNext = true; fireEvent.click(within(catalog).getByRole('button', { name: 'Search' }));
    await waitFor(() => expect(hold).toBeDefined());
    const previous = count(); await checkout();
    expect(await screen.findByText('Checkout successful')).toBeVisible();
    await waitFor(() => expect(count()).toBe(previous + 1));
    expect(await within(catalog).findByText('No equipment matches your filters.')).toBeVisible();
    await act(async () => hold?.({ items: [asset] }));
    expect(within(catalog).queryByRole('heading', { name: 'Camera' })).not.toBeInTheDocument();
    expect(within(catalog).getByRole('searchbox')).toHaveValue('TAG');
    expect(within(catalog).getByRole('combobox', { name: 'Availability' })).toHaveValue('true');
  });
  it('refreshes the same filtered catalog after confirmed return', async () => {
    const catalog = await setup(); const previous = count(); await returnLoan();
    expect(await screen.findByText('Return successful')).toBeVisible();
    await waitFor(() => expect(count()).toBe(previous + 1));
    expect(within(catalog).getByRole('textbox', { name: 'Category' })).toHaveValue('Media');
  });
  it('shows the returned asset in an already-mounted filtered catalog and rejects a late old read', async () => {
    const catalog = await setup(false);
    expect(within(catalog).queryByRole('heading', { name: 'Camera' })).not.toBeInTheDocument();
    holdNext = true; fireEvent.click(within(catalog).getByRole('button', { name: 'Search' }));
    await waitFor(() => expect(hold).toBeDefined());
    await returnLoan();
    expect(await within(catalog).findByRole('heading', { name: 'Camera' })).toBeVisible();
    await act(async () => hold?.({ items: [] }));
    expect(within(catalog).getByRole('heading', { name: 'Camera' })).toBeVisible();
    expect(within(catalog).getByRole('searchbox')).toHaveValue('TAG');
    expect(within(catalog).getByRole('textbox', { name: 'Category' })).toHaveValue('Media');
    expect(within(catalog).getByRole('combobox', { name: 'Availability' })).toHaveValue('true');
  });
  it('does not restore a stale detail after checkout removes it from filtered results', async () => {
    const catalog = await setup();
    fireEvent.click(within(catalog).getByRole('button', { name: 'View Details' }));
    await waitFor(() => expect(detail).toBeDefined());
    await checkout();
    expect(await within(catalog).findByText('No equipment matches your filters.')).toBeVisible();
    await act(async () => detail?.(asset));
    expect(within(catalog).queryByRole('region', { name: 'Equipment details' })).not.toBeInTheDocument();
  });
  it('refreshes the same filtered catalog after confirmed inventory creation', async () => {
    await setup(); const previous = count(); await createInventory();
    expect(await screen.findByText('Inventory saved.')).toBeVisible();
    await waitFor(() => expect(count()).toBe(previous + 1));
  });
  it('shows a newly created matching asset in the mounted filtered catalog and rejects a late old read', async () => {
    const catalog = await setup();
    expect(within(catalog).queryByRole('heading', { name: 'New camera' })).not.toBeInTheDocument();
    holdNext = true; fireEvent.click(within(catalog).getByRole('button', { name: 'Search' }));
    await waitFor(() => expect(hold).toBeDefined());
    await createInventory();
    expect(await within(catalog).findByRole('heading', { name: 'New camera' })).toBeVisible();
    await act(async () => hold?.({ items: [asset] }));
    expect(within(catalog).getByRole('heading', { name: 'New camera' })).toBeVisible();
    expect(within(catalog).getByRole('searchbox')).toHaveValue('TAG');
    expect(within(catalog).getByRole('textbox', { name: 'Category' })).toHaveValue('Media');
    expect(within(catalog).getByRole('combobox', { name: 'Availability' })).toHaveValue('true');
  });
  it.each(['checkout', 'return', 'inventory'] as const)('does not refresh or claim success after uncertain %s', async action => {
    await setup(); failure = 0; const previous = count();
    if (action === 'checkout') await checkout(); else if (action === 'return') await returnLoan(); else await createInventory();
    expect(await screen.findByText(/uncertain/i)).toBeVisible();
    expect(count()).toBe(previous);
    expect(screen.queryByText('Checkout successful')).not.toBeInTheDocument();
    expect(screen.queryByText('Return successful')).not.toBeInTheDocument();
    expect(screen.queryByText('Inventory saved.')).not.toBeInTheDocument();
  });
  it.each(['checkout', 'return', 'inventory'] as const)('does not refresh or claim success after rejected %s', async action => {
    await setup(); failure = 409; const previous = count();
    if (action === 'checkout') await checkout(); else if (action === 'return') await returnLoan(); else await createInventory();
    expect(await screen.findByText(/Mutation failed/)).toBeVisible();
    expect(count()).toBe(previous);
    expect(screen.queryByText('Checkout successful')).not.toBeInTheDocument();
    expect(screen.queryByText('Return successful')).not.toBeInTheDocument();
    expect(screen.queryByText('Inventory saved.')).not.toBeInTheDocument();
  });
  it.each(['checkout', 'return'] as const)('treats an unreadable 200 response as uncertain for %s', async action => {
    await setup(); failure = 200; const previous = count();
    if (action === 'checkout') await checkout(); else await returnLoan();
    expect(await screen.findByText(/result is uncertain/i)).toBeVisible();
    expect(count()).toBe(previous);
  });
});

describe('F08/F09 combined return refresh', () => {
  it('refreshes both mounted filtered catalog and history after return while discarding both stale reads', async () => {
    const base = mocks.request.getMockImplementation()!;
    let oldHistory!: (value: { items: never[] }) => void;
    let holdHistory = false;
    const completed = { id: 'loan', borrowRequestId: 'request', asset, borrower: pending.borrower,
      checkedOutAt: loan.checkedOutAt, dueAt: loan.dueAt, returnedAt: '2026-12-06T00:00:00.000Z', returnedLate: true,
      checkedOutBy: { id: 'c', displayName: 'Custodian' }, returnedBy: { id: 'c', displayName: 'Custodian' } };
    mocks.request.mockImplementation((path: string, options?: { body?: object }) => {
      if (path === '/custodian/loan-history') {
        if (holdHistory) { holdHistory = false; return new Promise(resolve => { oldHistory = resolve; }); }
        return Promise.resolve({ items: available ? [completed] : [] });
      }
      return base(path, options);
    });
    const catalog = await setup(false);
    fireEvent.click(screen.getByRole('button', { name: 'Completed History' }));
    expect(await screen.findByText('No completed Loans.')).toBeVisible();
    holdNext = true; fireEvent.click(within(catalog).getByRole('button', { name: 'Search' }));
    holdHistory = true; fireEvent.click(screen.getByRole('button', { name: 'Refresh history' }));
    await waitFor(() => { expect(hold).toBeDefined(); expect(oldHistory).toBeDefined(); });
    await returnLoan();
    expect(await within(catalog).findByRole('heading', { name: 'Camera' })).toBeVisible();
    const table = await screen.findByRole('table', { name: 'Completed History' });
    expect(table).toHaveTextContent('TAG'); expect(table).toHaveTextContent('Borrower');
    expect(within(catalog).getByRole('searchbox')).toHaveValue('TAG');
    expect(within(catalog).getByRole('textbox', { name: 'Category' })).toHaveValue('Media');
    expect(within(catalog).getByRole('combobox', { name: 'Availability' })).toHaveValue('true');
    await act(async () => { hold?.({ items: [] }); oldHistory({ items: [] }); });
    expect(within(catalog).getByRole('heading', { name: 'Camera' })).toBeVisible();
    expect(screen.getByRole('table', { name: 'Completed History' })).toHaveTextContent('TAG');
  });
  it.each([0, 409, 200])('does not refresh either view after unconfirmed return %s', async status => {
    const base = mocks.request.getMockImplementation()!;
    mocks.request.mockImplementation((path: string, options?: { body?: object }) =>
      path === '/custodian/loan-history' ? Promise.resolve({ items: [] }) : base(path, options));
    const catalog = await setup(false);
    fireEvent.click(screen.getByRole('button', { name: 'Completed History' }));
    expect(await screen.findByText('No completed Loans.')).toBeVisible();
    const beforeCatalog = count();
    const beforeHistory = mocks.request.mock.calls.filter(([path]) => path === '/custodian/loan-history').length;
    failure = status; await returnLoan();
    expect(await screen.findByText(/Mutation failed/)).toBeVisible();
    expect(screen.queryByText('Return successful')).not.toBeInTheDocument();
    expect(within(catalog).getByText('No equipment matches your filters.')).toBeVisible();
    expect(screen.getByText('No completed Loans.')).toBeVisible();
    expect(count()).toBe(beforeCatalog);
    expect(mocks.request.mock.calls.filter(([path]) => path === '/custodian/loan-history')).toHaveLength(beforeHistory);
  });
});
