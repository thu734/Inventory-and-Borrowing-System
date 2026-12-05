import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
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
  fireEvent.click(await screen.findByRole('button', { name: 'All requests' }));
  fireEvent.click(await screen.findByRole('button', { name: 'View Request details' }));
  expect(await screen.findByRole('button', { name: 'Back to Requests' })).toBeVisible();
  expect(await screen.findByText('Request ID: request-1')).toBeVisible();
  expect(api.request).toHaveBeenCalledWith('/custodian/borrow-requests/request-1');
  fireEvent.click(screen.getByRole('button', { name: 'Back to Requests' }));
  expect(await screen.findByRole('button', { name: 'All requests' })).toHaveAttribute('aria-pressed', 'true');
});
it('navigates the active Loans list to selected detail and back', async () => {
  render(<Harness initial={{ task: 'loans' }} />);
  fireEvent.click(await screen.findByRole('button', { name: 'View Loan details' }));
  expect(await screen.findByRole('button', { name: 'Back to Loans' })).toBeVisible();
  expect(await screen.findByText('Loan ID: loan-1')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Back to Loans' }));
  expect(await screen.findByRole('button', { name: 'View Loan details' })).toBeVisible();
});
