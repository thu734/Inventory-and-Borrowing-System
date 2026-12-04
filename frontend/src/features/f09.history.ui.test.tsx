import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BorrowerWorkspace } from './borrowing/BorrowerWorkspace';
import { CustodianWorkspace } from './custodian/CustodianWorkspace';
import { CompletedHistory } from './loans/CompletedHistory';
import { ApiError } from '../lib/api-client';

const mocks = vi.hoisted(() => ({ request: vi.fn(), retry: vi.fn() }));
vi.mock('../lib/api-client', async original => ({ ...await original<typeof import('../lib/api-client')>(), request: mocks.request }));
vi.mock('./auth/AuthProvider', () => ({ useAuth: () => ({ session: { user: { id: 'b', role: 'BORROWER' }, csrfToken: 'csrf' }, retry: mocks.retry }) }));
const asset = { id: 'a', assetCode: 'TAG-1', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: false };
const loan = { id: 'l', borrowRequestId: 'r', asset, borrower: { id: 'b', displayName: 'Owner Name' }, checkedOutAt: '2026-11-24T03:00:00.000Z', dueAt: '2026-12-01T03:00:00.000Z', overdue: false };
const history = { id: 'l', borrowRequestId: 'r', asset, checkedOutAt: loan.checkedOutAt, dueAt: loan.dueAt, returnedAt: '2026-12-02T03:00:00.000Z', returnedLate: true, checkedOutBy: { id: 'c', displayName: 'Checkout Custodian' }, returnedBy: { id: 'c', displayName: 'Return Custodian' } };
let returned: boolean;
let failure: number | null;
let delayHistory: ((value: unknown) => void) | undefined;
let deferHistory: boolean;
beforeEach(() => {
  returned = false; failure = null; delayHistory = undefined; deferHistory = false; mocks.request.mockReset(); mocks.retry.mockReset();
  mocks.request.mockImplementation(async (path: string) => {
    if (path === '/me/loans' || path === '/custodian/loans') return { items: returned ? [] : [loan] };
    if (path === '/me/loan-history' || path === '/custodian/loan-history') {
      if (deferHistory) { deferHistory = false; return new Promise(resolve => { delayHistory = resolve; }); }
      return { items: returned ? [path.startsWith('/custodian') ? { ...history, borrower: loan.borrower } : history] : [] };
    }
    if (path === '/custodian/loans/l/return') { if (failure !== null) throw new ApiError(failure, 'Return failed'); returned = true; return { ...loan, returnedAt: history.returnedAt, returnedBy: history.returnedBy }; }
    return { items: [] };
  });
});
afterEach(() => { window.location.hash = ''; });

describe('F09 checkpoint history UI', () => {
  it.each(['BORROWER', 'CUSTODIAN'] as const)('preserves equal-time server id order and exposes identifiers for %s', async role => {
    const rows = ['z-id', 'a-id'].map(id => ({ ...history, id, ...(role === 'CUSTODIAN' ? { borrower: loan.borrower } : {}) }));
    mocks.request.mockResolvedValue({ items: rows });
    render(<CompletedHistory role={role} />);
    const table = await screen.findByRole('table', { name: 'Completed History' });
    const rendered = within(table).getAllByRole('row').slice(1);
    expect(rendered.map(row => row.textContent)).toEqual([expect.stringContaining('z-id'), expect.stringContaining('a-id')]);
    fireEvent.click(within(rendered[0]).getByText('Record identifiers'));
    expect(within(rendered[0]).getByText('Loan ID').nextElementSibling).toHaveTextContent('z-id');
    expect(within(rendered[0]).getByText('Request ID').nextElementSibling).toHaveTextContent('r');
    expect(within(rendered[0]).getByText('Asset ID').nextElementSibling).toHaveTextContent('a');
    expect(within(rendered[0]).getByText('z-id')).toBeVisible();
    expect(within(rendered[0]).getByText('Request ID').nextElementSibling).toBeVisible();
    expect(within(rendered[0]).getByText('Asset ID').nextElementSibling).toBeVisible();
    if (role === 'CUSTODIAN') {
      expect(within(rendered[0]).getByText('Borrower ID').nextElementSibling).toHaveTextContent('b');
      expect(within(rendered[0]).getByText('Borrower ID').nextElementSibling).toBeVisible();
    }
  });
  it.each(['BORROWER', 'CUSTODIAN'] as const)('renders mixed historical/current history safely for %s', async role => {
    const historical = { ...history, id: 'historical', returnedBy: null };
    const items = [historical, history].map(item => role === 'CUSTODIAN' ? { ...item, borrower: loan.borrower } : item);
    mocks.request.mockResolvedValue({ items });
    render(<CompletedHistory role={role} />);
    const table = await screen.findByRole('table', { name: 'Completed History' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent('Return Custodian not recorded');
    expect(rows[1]).toHaveTextContent('Checkout Custodian');
    expect(within(rows[1]).getByText('Checkout Custodian ID').nextElementSibling).toHaveTextContent('c');
    expect(rows[1]).toHaveTextContent('02/12/2026, 10:00');
    expect(rows[1]).toHaveTextContent('Late');
    expect(rows[2]).toHaveTextContent('Return Custodian');
    expect(within(rows[2]).getByText('Return Custodian ID').nextElementSibling).toHaveTextContent('c');
    expect(rows[2]).not.toHaveTextContent('Return Custodian not recorded');
    if (role === 'CUSTODIAN') expect(rows[1]).toHaveTextContent('Owner Name');
    else expect(table).not.toHaveTextContent('Owner Name');
    expect(mocks.request).toHaveBeenCalledWith(role === 'BORROWER' ? '/me/loan-history' : '/custodian/loan-history');
  });
  it('shows owner history separately from active loans, with Bangkok times and no borrower identity', async () => {
    returned = true;
    render(<BorrowerWorkspace />);
    fireEvent.click(screen.getByRole('button', { name: 'My Active Loans' }));
    expect(await screen.findByText('No active Loans.')).toBeVisible();
    fireEvent.click(within(screen.getByRole('region', { name: 'Your borrowing records' })).getByRole('button', { name: 'Completed History' }));
    const table = await screen.findByRole('table', { name: 'Completed History' });
    expect(within(table).getByText('TAG-1')).toBeVisible();
    expect(table).toHaveTextContent('Camera'); expect(table).toHaveTextContent('Media');
    expect(table).toHaveTextContent('24/11/2026, 10:00'); expect(table).toHaveTextContent('01/12/2026, 10:00');
    expect(table).toHaveTextContent('02/12/2026, 10:00'); expect(table).toHaveTextContent('Late');
    expect(table).not.toHaveTextContent('Owner Name');
    expect(mocks.request).toHaveBeenCalledWith('/me/loan-history');
  });
  it('shows department history with borrower identity after confirmed return without reload and ignores stale reads', async () => {
    render(<CustodianWorkspace />);
    fireEvent.click(await screen.findByRole('button', { name: 'Completed History' }));
    expect(await screen.findByText('No completed Loans.')).toBeVisible();
    deferHistory = true;
    fireEvent.click(screen.getByRole('button', { name: 'Refresh history' }));
    await waitFor(() => expect(delayHistory).toBeDefined());
    fireEvent.click(await screen.findByRole('button', { name: 'Return' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
    expect(await screen.findByText('No active Loans.')).toBeVisible();
    const table = await screen.findByRole('table', { name: 'Completed History' });
    expect(table).toHaveTextContent('TAG-1'); expect(table).toHaveTextContent('Owner Name');
    expect(table).toHaveTextContent('02/12/2026, 10:00'); expect(table).toHaveTextContent('Late');
    await act(async () => delayHistory?.({ items: [] }));
    expect(screen.getByRole('table', { name: 'Completed History' })).toHaveTextContent('TAG-1');
  });
  it('shows loading, empty, error and retry states', async () => {
    let finish!: (value: unknown) => void;
    mocks.request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<BorrowerWorkspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Completed History' }));
    expect(await screen.findByRole('status', { name: 'History loading' })).toBeVisible();
    await act(async () => finish({ items: [] }));
    expect(await screen.findByText('No completed Loans.')).toBeVisible();
    mocks.request.mockRejectedValueOnce(new Error('History unavailable'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh history' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('History unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Retry history' }));
    expect(await screen.findByText('No completed Loans.')).toBeVisible();
  });
  it('reads the returned loan in Borrower history and removes it from active loans without a page reload', async () => {
    render(<><BorrowerWorkspace /><CustodianWorkspace /></>);
    fireEvent.click(screen.getByRole('button', { name: 'My Active Loans' }));
    expect(await screen.findByRole('button', { name: /TAG-1/ })).toBeVisible();
    fireEvent.click(await screen.findByRole('button', { name: 'Return' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
    expect(await screen.findByText('Return successful')).toBeVisible();
    fireEvent.click(within(screen.getByRole('region', { name: 'Your borrowing records' })).getByRole('button', { name: 'Completed History' }));
    expect(await screen.findByRole('table', { name: 'Completed History' })).toHaveTextContent('TAG-1');
    fireEvent.click(screen.getByRole('button', { name: 'My Active Loans' }));
    expect(await within(screen.getByRole('region', { name: 'Your borrowing records' })).findByText('No active Loans.')).toBeVisible();
  });
  it.each([0, 409])('does not refresh history after return failure %s', async status => {
    failure = status;
    render(<CustodianWorkspace />);
    fireEvent.click(await screen.findByRole('button', { name: 'Completed History' }));
    expect(await screen.findByText('No completed Loans.')).toBeVisible();
    const reads = mocks.request.mock.calls.filter(([path]) => path === '/custodian/loan-history').length;
    fireEvent.click(await screen.findByRole('button', { name: 'Return' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Return failed');
    expect(screen.queryByText('Return successful')).not.toBeInTheDocument();
    expect(screen.getByText('No completed Loans.')).toBeVisible();
    expect(mocks.request.mock.calls.filter(([path]) => path === '/custodian/loan-history')).toHaveLength(reads);
  });
});
