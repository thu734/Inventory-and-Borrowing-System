import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { CustodianWorkspace } from './CustodianWorkspace';
import type { CustodianPage } from './CustodianPages';

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', async original => ({ ...(await original<typeof import('../../lib/api-client')>()), request: api.request }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ session: { user: { role: 'CUSTODIAN' }, csrfToken: 'csrf' }, retry: vi.fn() }) }));
const asset = { id: 'asset-1', assetCode: 'CAM-1', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: true };
const borrower = { id: 'b', displayName: 'Borrower' };
const request = { id: 'request-1', asset, borrower, status: 'PENDING', createdAt: '2026-11-27T10:00:00Z', fulfilledAt: null };
const loan = { id: 'loan-1', borrowRequestId: request.id, borrower, asset, checkedOutAt: '2026-11-27T10:00:00Z', dueAt: '2026-12-04T10:00:00Z', overdue: false };
beforeEach(() => {
  api.request.mockReset();
  api.request.mockImplementation(async (path: string) => {
    if (path === '/custodian/borrow-requests/request-1') return request;
    if (path.startsWith('/custodian/borrow-requests')) return { items: [request] };
    if (path === '/custodian/loans') return { items: [loan] };
    return { items: [] };
  });
});
function Harness({ initial }: { initial: CustodianPage }) {
  const [page, setPage] = useState(initial);
  return <CustodianWorkspace task={page.task} detailId={page.id} onNavigate={setPage} />;
}
it('navigates Requests list to authoritative detail and back while retaining the filter', async () => {
  render(<Harness initial={{ task: 'requests' }} />);
  const queue = await screen.findByRole('region', { name: 'Borrowing Requests' });
  await within(queue).findByRole('button', { name: 'Checkout' });
  expect(within(queue).queryByText('Request ID: request-1')).not.toBeInTheDocument();
  // F-04 requires these fields in the list; progressive disclosure must retain them.
  expect(within(queue).getByText('Media')).toBeVisible();
  expect(within(queue).getByText('SERVICEABLE')).toBeVisible();
  expect(queue.querySelector('time')?.dateTime).toBe(request.createdAt);
  const actions = within(queue).getByRole('button', { name: 'Checkout' }).closest('footer')!;
  expect(within(actions).getByRole('button', { name: 'View Request details' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'All requests' }));
  fireEvent.click(await screen.findByRole('button', { name: 'View Request details' }));
  expect(await screen.findByRole('button', { name: 'Back to Requests' })).toBeVisible();
  expect(await screen.findByText('Request ID: request-1')).toBeVisible();
  expect(api.request).toHaveBeenCalledWith('/custodian/borrow-requests/request-1');
  fireEvent.click(screen.getByRole('button', { name: 'Back to Requests' }));
  expect(await screen.findByRole('button', { name: 'All requests' })).toHaveAttribute('aria-pressed', 'true');
});
it('navigates the active Loans list to selected detail and back', async () => {
  render(<Harness initial={{ task: 'loans' }} />);
  const details = await screen.findByRole('button', { name: 'View Loan details' });
  const list = screen.getByRole('region', { name: 'Active Loans' });
  expect(within(list).queryByText('Loan ID: loan-1')).not.toBeInTheDocument();
  // F-06 requires checkout as well as due time in active-loan views.
  expect(list.querySelector(`time[datetime="${loan.checkedOutAt}"]`)).not.toBeNull();
  expect(list.querySelector(`time[datetime="${loan.dueAt}"]`)).not.toBeNull();
  expect(within(list).getByText('ACTIVE')).toBeVisible();
  expect(within(list).getByRole('button', { name: 'Return' })).toBeEnabled();
  const actions = within(list).getByRole('button', { name: 'Return' }).closest('footer')!;
  expect(within(actions).getByRole('button', { name: 'View Loan details' })).toBeEnabled();
  expect(within(list).getByText('ACTIVE').closest('.custodian-card-header')).not.toBeNull();
  fireEvent.click(details);
  expect(await screen.findByRole('button', { name: 'Back to Loans' })).toBeVisible();
  expect(await screen.findByText('Loan ID: loan-1')).toBeVisible();
  expect(screen.getByRole('region', { name: 'Active Loans' })).toHaveTextContent('Media');
  expect(screen.getByRole('button', { name: 'Return' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Back to Loans' }));
  expect(await screen.findByRole('button', { name: 'View Loan details' })).toBeVisible();
});

it('keeps transition timestamps in authoritative request detail, not summary cards', async () => {
  const completed = { ...request, status: 'CANCELLED', cancelledAt: '2026-11-28T10:00:00Z' };
  api.request.mockImplementation(async path => path === '/custodian/borrow-requests/request-1' ? completed : { items: [completed] });
  render(<Harness initial={{ task: 'requests' }} />);
  const view = await screen.findByRole('button', { name: 'View Request details' });
  const list = screen.getByRole('region', { name: 'Borrowing Requests' });
  expect(list.querySelector(`time[datetime="${completed.cancelledAt}"]`)).toBeNull();
  expect(within(list).queryByRole('button', { name: 'Checkout' })).not.toBeInTheDocument();
  fireEvent.click(view);
  await screen.findByText('Request ID: request-1');
  expect(list.querySelector(`time[datetime="${completed.cancelledAt}"]`)).not.toBeNull();
  expect(within(list).queryByRole('button', { name: 'Checkout' })).not.toBeInTheDocument();
});

it('keeps unavailable checkout explanation and detail navigation in the shared card footer', async () => {
  api.request.mockResolvedValue({ items: [{ ...request, asset: { ...asset, available: false } }] });
  render(<Harness initial={{ task: 'requests' }} />);
  const checkout = await screen.findByRole('button', { name: 'Checkout unavailable' });
  const footer = checkout.closest('footer')!;
  expect(checkout).toBeDisabled();
  expect(within(footer).getByRole('button', { name: 'View Request details' })).toBeEnabled();
  expect(footer).toHaveTextContent('This request cannot be checked out until the equipment is available.');
});
