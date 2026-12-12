import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/api-client';
import { InventoryReport, type InventorySummary } from './InventoryReport';
const api = vi.hoisted(() => ({ request: vi.fn(), retry: vi.fn() }));
vi.mock('../../lib/api-client', async original => ({ ...(await original<typeof import('../../lib/api-client')>()), request: api.request }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ retry: api.retry }) }));
const summary: InventorySummary = { totalAssets: 7, availableAssets: 2, activeLoans: 3, overdueLoans: 1,
  byCategory: [{ category: 'Zebra', count: 2 }, { category: 'alpha', count: 3 }, { category: 'é', count: 2 }],
  byServiceability: { SERVICEABLE: 5, MAINTENANCE: 2, RETIRED: 0 } };
const zero: InventorySummary = { totalAssets: 0, availableAssets: 0, activeLoans: 0, overdueLoans: 0, byCategory: [], byServiceability: { SERVICEABLE: 0, MAINTENANCE: 0, RETIRED: 0 } };
beforeEach(() => { api.request.mockReset(); api.retry.mockReset(); api.request.mockResolvedValue(summary); });
it('TEST-F10-05 renders authoritative values, zero serviceability and exact server category order', async () => {
  render(<InventoryReport active />);
  const categories = await screen.findByRole('table', { name: 'Assets by category' });
  expect(within(categories).getAllByRole('rowheader').map(cell => cell.textContent)).toEqual(['Zebra', 'alpha', 'é']);
  for (const key of ['totalAssets', 'availableAssets', 'activeLoans', 'overdueLoans'] as const) expect(document.querySelector(`[data-report-value="${key}"]`)).toHaveTextContent(String(summary[key]));
  expect(within(screen.getByRole('table', { name: 'Assets by serviceability' })).getByRole('row', { name: 'Retired 0' })).toBeVisible();
  expect(api.request).toHaveBeenCalledExactlyOnceWith('/custodian/reports/inventory');
});
it('distinguishes loading from an authoritative empty report', async () => {
  let finish!: (value: InventorySummary) => void;
  api.request.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<InventoryReport active />);
  expect(screen.getByText('Loading report…')).toBeVisible();
  expect(screen.queryByText('No categories.')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Refresh Reports' })).toBeDisabled();
  await act(async () => finish(zero));
  expect(screen.getByText('No categories.')).toBeVisible();
  expect(document.querySelector('[data-report-value="totalAssets"]')).toHaveTextContent('0');
  expect(within(screen.getByRole('table', { name: 'Assets by serviceability' })).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['0', '0', '0']);
});
it.each([new ApiError(500, 'private SQL detail'), new ApiError(0, 'offline'), new ApiError(200, 'unreadable')])('has a sanitized persistent failure and explicit recovery (%s)', async failure => {
  api.request.mockRejectedValueOnce(failure);
  render(<InventoryReport active />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load the inventory report');
  expect(screen.queryByText('private SQL detail')).not.toBeInTheDocument();
  expect(api.request).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Retry report' }));
  expect(await screen.findByRole('table', { name: 'Assets by category' })).toBeVisible();
  expect(api.request).toHaveBeenCalledTimes(2);
});
it('rejects incomplete successful data instead of displaying invented zeros', async () => {
  api.request.mockResolvedValueOnce({ totalAssets: 7 });
  render(<InventoryReport active />);
  await screen.findByRole('alert');
  expect(document.querySelector('[data-report-value]')).toBeNull();
});
it('marks retained results stale during refresh and after a failed refresh', async () => {
  render(<InventoryReport active />);
  await screen.findByRole('table', { name: 'Assets by category' });
  let fail!: (reason: unknown) => void;
  api.request.mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = reject; }));
  fireEvent.click(screen.getByRole('button', { name: 'Refresh Reports' }));
  expect(screen.getByText('Updating report…')).toBeVisible();
  expect(screen.getByText(/values may be out of date/)).toBeVisible();
  await act(async () => fail(new ApiError(503, 'unavailable')));
  expect(await screen.findByRole('alert')).toBeVisible();
  expect(screen.getByText(/values may be out of date/)).toBeVisible();
});
it('makes no inactive reads and rejects an old response after re-entry', async () => {
  let old!: (value: InventorySummary) => void;
  api.request.mockImplementationOnce(() => new Promise(resolve => { old = resolve; }));
  const view = render(<InventoryReport active />);
  view.rerender(<InventoryReport active={false} refreshVersion={1} />);
  view.rerender(<InventoryReport active={false} refreshVersion={2} />);
  expect(api.request).toHaveBeenCalledTimes(1);
  view.rerender(<InventoryReport active refreshVersion={2} />);
  await screen.findByRole('table', { name: 'Assets by category' });
  await act(async () => old(zero));
  expect(document.querySelector('[data-report-value="totalAssets"]')).toHaveTextContent('7');
  expect(api.request).toHaveBeenCalledTimes(2);
});
it('refreshes an active report on confirmed invalidation', async () => {
  const view = render(<InventoryReport active />);
  await screen.findByRole('table', { name: 'Assets by category' });
  api.request.mockResolvedValueOnce(zero);
  view.rerender(<InventoryReport active refreshVersion={1} />);
  expect(await screen.findByText('No categories.')).toBeVisible();
});
it.each([401, 403])('clears protected data and handles HTTP %s', async status => {
  const view = render(<InventoryReport active />);
  await screen.findByRole('table', { name: 'Assets by category' });
  api.request.mockRejectedValueOnce(new ApiError(status, 'denied'));
  view.rerender(<InventoryReport active refreshVersion={1} />);
  await waitFor(() => expect(screen.queryByRole('table', { name: 'Assets by category' })).not.toBeInTheDocument());
  expect(api.retry).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
  if (status === 403) expect(screen.getByRole('alert')).toHaveTextContent('Access restricted');
});

it('ignores an older active report response after confirmed-write invalidation', async () => {
  let old!: (value: InventorySummary) => void;
  api.request.mockImplementationOnce(() => new Promise(resolve => { old = resolve; }));
  const view = render(<InventoryReport active />);
  view.rerender(<InventoryReport active refreshVersion={1} />);
  await screen.findByRole('table', { name: 'Assets by category' });
  expect(document.querySelector('[data-report-value="totalAssets"]')?.textContent).toBe('7');
  await act(async () => old(zero));
  expect(document.querySelector('[data-report-value="totalAssets"]')?.textContent).toBe('7');
  expect(api.request).toHaveBeenCalledTimes(2);
});
