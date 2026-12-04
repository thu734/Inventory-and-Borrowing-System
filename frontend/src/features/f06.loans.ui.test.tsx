import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { BorrowerWorkspace } from './borrowing/BorrowerWorkspace';
import { CustodianWorkspace } from './custodian/CustodianWorkspace';

const mocks = vi.hoisted(() => ({ request: vi.fn(), retry: vi.fn() }));
vi.mock('../lib/api-client', async original => ({
  ...await original<typeof import('../lib/api-client')>(), request: mocks.request
}));
vi.mock('./auth/AuthProvider', () => ({ useAuth: () => ({
  session: { user: { id: 'user', role: 'BORROWER' }, csrfToken: 'csrf' }, retry: mocks.retry
}) }));

const checkout = '2026-11-24T03:00:00.000Z';
const due = '2026-12-01T03:00:00.000Z';
const asset = { id: '41f81203-9156-4be0-8488-e72fdc734301', assetCode: 'F06-UNIT',
  modelName: 'Test equipment', category: 'Test', serviceability: 'SERVICEABLE', available: false };
const loan = { id: '51f81203-9156-4be0-8488-e72fdc734301', borrowRequestId: '31f81203-9156-4be0-8488-e72fdc734301',
  borrower: { id: 'user', displayName: 'Borrower' }, asset, checkedOutAt: checkout, dueAt: due, overdue: true };

beforeEach(() => { mocks.request.mockReset(); mocks.retry.mockReset(); });
afterEach(() => { window.location.hash = ''; });
function expectBangkokDates(element: HTMLElement) {
  const checkoutTime = element.querySelector(`time[datetime="${checkout}"]`);
  const dueTime = element.querySelector(`time[datetime="${due}"]`);
  expect(checkoutTime).toHaveTextContent('24/11/2026, 10:00');
  expect(dueTime).toHaveTextContent('01/12/2026, 10:00');
  expect(element).toHaveTextContent(/Bangkok/i);
}

describe('F-06 active-loan display', () => {
  it('Borrower list and detail show server overdue state and Bangkok times', async () => {
    window.location.hash = '#loans';
    mocks.request.mockImplementation(async (path: string) => path === '/me/loans' ? { items: [loan] } : loan);
    render(<BorrowerWorkspace />);
    const button = await screen.findByRole('button', { name: /F06-UNIT/ });
    const row = button.closest('tr')!;
    expect(within(row).getByText('OVERDUE')).toBeVisible();
    expectBangkokDates(row);
    fireEvent.click(button);
    await screen.findByRole('heading', { name: 'Active Loan detail' });
    fireEvent.click(screen.getByText('Record identifiers'));
    const detail = await screen.findByText(loan.id);
    const record = detail.closest('.record-detail') as HTMLElement;
    expect(within(record).getByText('OVERDUE')).toBeVisible();
    expectBangkokDates(record);
  });
  it('Custodian uses server status for active and overdue loans, independent of browser time', async () => {
    const active = { ...loan, id: '61f81203-9156-4be0-8488-e72fdc734301', asset: { ...asset, assetCode: 'F06-ACTIVE' }, overdue: false };
    mocks.request.mockImplementation(async (path: string) => path === '/custodian/loans' ? { items: [loan, active] } : { items: [] });
    render(<CustodianWorkspace />);
    const overdueRow = (await screen.findByText('F06-UNIT')).closest('li')!;
    const activeRow = screen.getByText('F06-ACTIVE').closest('li')!;
    expect(within(overdueRow).getByText('OVERDUE')).toBeVisible();
    expect(within(activeRow).getByText('ACTIVE')).toBeVisible();
    expectBangkokDates(overdueRow);
    expectBangkokDates(activeRow);
    expect(within(overdueRow).getByRole('button', { name: 'Return' })).toBeEnabled();
  });
  it('Borrower uses the server active flag even for a past due date', async () => {
    window.location.hash = '#loans';
    mocks.request.mockResolvedValue({ items: [{ ...loan, dueAt: '2000-01-01T00:00:00.000Z', overdue: false }] });
    render(<BorrowerWorkspace />);
    const row = (await screen.findByRole('button', { name: /F06-UNIT/ })).closest('tr')!;
    expect(within(row).getByText('ACTIVE')).toBeVisible();
  });
});
