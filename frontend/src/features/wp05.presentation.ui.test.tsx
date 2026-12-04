import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EquipmentCatalog } from './catalog/EquipmentCatalog';
import { BorrowerWorkspace } from './borrowing/BorrowerWorkspace';
import { CompletedHistory } from './loans/CompletedHistory';
import { ApiError, request } from '../lib/api-client';
vi.mock('../lib/api-client', async original => ({ ...await original<typeof import('../lib/api-client')>(), request: vi.fn() }));
vi.mock('./auth/AuthProvider', () => ({ useAuth: () => ({ session: { user: { id: 'owner', role: 'BORROWER' }, csrfToken: 'csrf' }, retry: vi.fn() }) }));
const api = vi.mocked(request);
const asset = { id: '31f81203-9156-4be0-8488-e72fdc734301', assetCode: 'WP05-LONG-'+ 'X'.repeat(110), modelName: 'Laboratory camera', category: 'Media', serviceability: 'SERVICEABLE', available: true };
const row = { id: '51f81203-9156-4be0-8488-e72fdc734301', asset, status: 'PENDING', createdAt: '2026-12-01T08:00:00Z' };
const history = { ...row, borrowRequestId: row.id, checkedOutAt: '2026-11-01T00:00:00Z', dueAt: '2026-11-08T00:00:00Z', returnedAt: '2026-11-09T00:00:00Z', returnedLate: true, checkedOutBy: { id: 'actor-long-id', displayName: 'Actual Custodian' }, returnedBy: null };
beforeEach(() => { api.mockReset(); });
afterEach(() => { window.history.replaceState(null, '', '/'); });
it('L-02 presents a dedicated authoritative equipment detail, without catalog filters', async () => {
  api.mockImplementation(async path => path === '/assets' ? { items: [asset] } : asset);
  render(<EquipmentCatalog canBorrow detailId={asset.id} />);
  expect(await screen.findByRole('region', { name: 'Equipment details' })).toHaveTextContent(asset.assetCode);
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to equipment' })).toHaveAttribute('href', '#/equipment');
  expect(api).toHaveBeenCalledWith(`/assets/${asset.id}`);
  expect(api).not.toHaveBeenCalledWith('/assets');
});
it('UI-08 presents owned request dates and detail retrieval without inventing fulfillment dates', async () => {
  window.history.replaceState(null, '', '#/my-requests');
  api.mockResolvedValue({ items: [row] });
  render(<BorrowerWorkspace />);
  const table = await screen.findByRole('table', { name: 'My Requests' });
  expect(table).toHaveTextContent('01/12/2026, 15:00');
  expect(within(table).getByRole('button', { name: new RegExp(asset.assetCode.slice(0, 15)) })).toBeVisible();
  expect(table).not.toHaveTextContent('Fulfilled at');
});
it('L-04 keeps all identifiers in a labeled disclosure and preserves null attribution', async () => {
  api.mockResolvedValue({ items: [history] });
  render(<CompletedHistory role="BORROWER" />);
  const table = await screen.findByRole('table', { name: 'Completed History' });
  expect(table).toHaveTextContent('Return Custodian not recorded');
  fireEvent.click(within(table).getByText('Record identifiers'));
  expect(within(table).getByText('actor-long-id')).toBeVisible();
  expect(table).toHaveTextContent('Request ID');
  expect(table).toHaveTextContent('Asset ID');
});


it.each([[false, false], [true, false], [false, true]])('permits only eligible Borrower detail actions (canBorrow=%s, available=%s)', async (canBorrow, available) => {
  api.mockResolvedValue({ ...asset, available, serviceability: available ? 'SERVICEABLE' : 'MAINTENANCE' });
  render(<EquipmentCatalog canBorrow={canBorrow} detailId={asset.id} />);
  expect((await screen.findAllByText(asset.assetCode))[0]).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Request equipment' })).not.toBeInTheDocument();
  if (!canBorrow) expect(screen.getByRole('link', { name: 'Open Inventory' })).toHaveAttribute('href', '#/inventory/assets');
});
it('detail read failure is retryable while a missing Asset is not presented as a database outage', async () => {
  api.mockRejectedValueOnce(new ApiError(500, 'Service unavailable')).mockResolvedValueOnce(asset);
  const view = render(<EquipmentCatalog canBorrow detailId={asset.id} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
  fireEvent.click(screen.getByRole('button', { name: 'Retry equipment details' }));
  expect(await screen.findByRole('link', { name: 'Request equipment' })).toBeVisible();
  view.unmount();
  api.mockRejectedValueOnce(new ApiError(404, 'Equipment not found'));
  render(<EquipmentCatalog canBorrow detailId={asset.id} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('not found');
  expect(screen.queryByRole('button', { name: 'Retry equipment details' })).not.toBeInTheDocument();
});
it('a late detail response cannot overwrite a newly selected Asset', async () => {
  let old!: (value: unknown) => void;
  api.mockImplementationOnce(() => new Promise(resolve => { old = resolve; })).mockResolvedValueOnce({ ...asset, id: row.id, assetCode: 'NEW-ASSET' });
  const view = render(<EquipmentCatalog canBorrow detailId={asset.id} />);
  view.rerender(<EquipmentCatalog canBorrow detailId={row.id} />);
  expect((await screen.findAllByText('NEW-ASSET'))[0]).toBeVisible();
  await act(async () => old(asset));
  expect(screen.queryByText(asset.assetCode)).not.toBeInTheDocument();
});
it('catalog preserves server order and creates canonical selected-UUID links', async () => {
  api.mockResolvedValue({ items: [asset, { ...asset, id: row.id, assetCode: 'SECOND', modelName: 'Second model' }] });
  render(<EquipmentCatalog canBorrow routed />);
  await screen.findByRole('heading', { name: 'Second model' });
  const links = screen.getAllByRole('link', { name: 'View Details' });
  expect(links.map(link => link.getAttribute('href'))).toEqual([`#/equipment/${asset.id}`, `#/equipment/${row.id}`]);
});

it('does not carry a loaded Loan detail into request review after navigation', async () => {
  const loanPath = `/my-loans/${row.id}`;
  window.history.replaceState(null, '', '#'+loanPath);
  api.mockImplementation(async path => path.startsWith('/me/loans/') ? { ...row, status: undefined, borrowRequestId: row.id, checkedOutAt: history.checkedOutAt, dueAt: history.dueAt, overdue: true } : asset);
  const view = render(<BorrowerWorkspace route={{ task:'my-loans', path:loanPath, id:row.id, state:'page', role:'BORROWER' }} />);
  expect(await screen.findByText('Record identifiers')).toBeVisible();
  const requestPath = `/equipment/${asset.id}/request`;
  window.history.replaceState(null, '', '#'+requestPath);
  view.rerender(<BorrowerWorkspace route={{ task:'equipment', path:requestPath, id:asset.id, request:true, state:'page', role:'BORROWER' }} />);
  expect(await screen.findByRole('heading', { name:'Request selected Asset' })).toBeVisible();
  expect(screen.queryByText('Record identifiers')).not.toBeInTheDocument();
  expect(screen.queryByText(/Requested \(Bangkok time\): Unavailable/)).not.toBeInTheDocument();
});
