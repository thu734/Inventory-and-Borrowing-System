import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { CustodianWorkspace } from './CustodianWorkspace';
import { CheckoutDialog } from './CheckoutDialog';

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', async original => ({ ...(await original<typeof import('../../lib/api-client')>()), request: api.request }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ session: { user: { role: 'CUSTODIAN' }, csrfToken: 'csrf' }, retry: vi.fn() }) }));
const loan = { id: 'loan-1', borrowRequestId: 'request-1', borrower: { id: 'b', displayName: 'Borrower' }, asset: { id: 'a', assetCode: 'CAM-1', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: false }, checkedOutAt: '2026-11-27T10:00:00Z', dueAt: '2026-12-04T10:00:00Z', overdue: false };
const pending = { id: 'request-1', borrower: loan.borrower, asset: { ...loan.asset, available: true }, status: 'PENDING', createdAt: loan.checkedOutAt, fulfilledAt: null };
beforeEach(() => { api.request.mockReset(); });

it('keeps an uncertain return blocked when the reconciliation read fails', async () => {
  let readFails = false;
  api.request.mockImplementation(async (path: string, options?: { body?: unknown }) => {
    if (options?.body) throw new Error('Connection lost');
    if (readFails) throw new Error('Read failed');
    return { items: path === '/custodian/loans' ? [loan] : [] };
  });
  render(<CustodianWorkspace task="loans" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Return' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
  expect(await screen.findByText(/result is uncertain/i)).toBeVisible();
  readFails = true;
  fireEvent.click(screen.getByRole('button', { name: 'Refresh records' }));
  await waitFor(() => expect(screen.getByText('Read failed')).toBeVisible());
  expect(screen.queryByRole('button', { name: 'Return' })).not.toBeInTheDocument();
  expect(screen.queryByText('Return successful')).not.toBeInTheDocument();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
});

it('retains an uncertain return across navigation without repeating the write', async () => {
  api.request.mockImplementation(async (path: string, options?: { body?: unknown }) => {
    if (options?.body) throw new Error('Connection lost');
    return { items: path === '/custodian/loans' ? [loan] : [] };
  });
  const view = render(<CustodianWorkspace task="loans" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Return' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
  expect(await screen.findByText(/result is uncertain/i)).toBeVisible();
  view.rerender(<CustodianWorkspace task="requests" />);
  view.rerender(<CustodianWorkspace task="loans" />);
  expect(await screen.findByRole('button', { name: 'Return' })).toBeDisabled();
  expect(screen.queryByText('Return successful')).not.toBeInTheDocument();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
});

it('preserves an uncertain return between Loan list and detail, through re-entry and failed refresh', async () => {
  let readFails = false;
  api.request.mockImplementation(async (path: string, options?: { body?: unknown }) => {
    if (options?.body) throw new Error('Connection lost');
    if (readFails) throw new Error('Read failed');
    return { items: path === '/custodian/loans' ? [loan] : [] };
  });
  const view = render(<CustodianWorkspace task="loans" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Return' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
  expect(await screen.findByText(/return result is uncertain/i)).toBeVisible();
  view.rerender(<CustodianWorkspace task="loans" detailId="loan-1" />);
  expect(await screen.findByRole('button', { name: 'Return' })).toBeDisabled();
  view.rerender(<CustodianWorkspace task="loans" />);
  expect(await screen.findByRole('button', { name: 'Return' })).toBeDisabled();
  view.rerender(<CustodianWorkspace task="requests" />);
  view.rerender(<CustodianWorkspace task="loans" detailId="loan-1" />);
  expect(await screen.findByRole('button', { name: 'Return' })).toBeDisabled();
  readFails = true;
  fireEvent.click(screen.getByRole('button', { name: 'Refresh records' }));
  expect(await screen.findByText('Read failed')).toBeVisible();
  expect(screen.queryByText('Return successful')).not.toBeInTheDocument();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
});

it('retains an uncertain checkout through detail, list re-entry and failed refresh', async () => {
  let readFails = false;
  api.request.mockImplementation(async (path: string, options?: { body?: unknown }) => {
    if (options?.body) throw new Error('Connection lost');
    if (readFails) throw new Error('Read failed');
    if (path === '/custodian/borrow-requests/request-1') return pending;
    return { items: path.startsWith('/custodian/borrow-requests') ? [pending] : [] };
  });
  const view = render(<CustodianWorkspace task="requests" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Checkout' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm checkout' }));
  expect(await screen.findByText(/checkout result is uncertain/i)).toBeVisible();
  view.rerender(<CustodianWorkspace task="requests" detailId="request-1" />);
  expect(await screen.findByRole('button', { name: 'Checkout' })).toBeDisabled();
  view.rerender(<CustodianWorkspace task="loans" />);
  view.rerender(<CustodianWorkspace task="requests" />);
  expect(await screen.findByRole('button', { name: 'Checkout' })).toBeDisabled();
  readFails = true;
  fireEvent.click(screen.getByRole('button', { name: 'Refresh records' }));
  expect(await screen.findByText('Read failed')).toBeVisible();
  expect(screen.queryByText('Checkout successful')).not.toBeInTheDocument();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
});

it('closes an unsubmitted checkout confirmation on task departure and releases modal isolation', async () => {
  api.request.mockImplementation(async (path: string) => ({ items: path.startsWith('/custodian/borrow-requests') ? [pending] : [] }));
  const view = render(<CustodianWorkspace task="requests" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Checkout' }));
  expect(screen.getByRole('button', { name: 'Confirm checkout' })).toBeVisible();
  view.rerender(<CustodianWorkspace task="loans" />);
  await screen.findByText('No active Loans.');
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(document.querySelector('[inert]')).toBeNull();
  screen.getByRole('button', { name: 'Refresh records' }).focus();
  expect(screen.getByRole('button', { name: 'Refresh records' })).toHaveFocus();
  view.rerender(<CustodianWorkspace task="requests" />);
  expect(await screen.findByRole('button', { name: 'Checkout' })).toBeEnabled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(0);
});

it('keeps a pending checkout single-flight across navigation and emits one confirmed callback', async () => {
  let finish!: (value: unknown) => void;
  let committed = false;
  const onCheckout = vi.fn();
  api.request.mockImplementation((path: string, options?: { body?: unknown }) => {
    if (options?.body) return new Promise(resolve => { finish = resolve; });
    return Promise.resolve({ items: path.startsWith('/custodian/borrow-requests') && !committed ? [pending] : [] });
  });
  const view = render(<CustodianWorkspace task="requests" onCheckout={onCheckout} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Checkout' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm checkout' }));
  view.rerender(<CustodianWorkspace task="loans" onCheckout={onCheckout} />);
  view.rerender(<CustodianWorkspace task="requests" onCheckout={onCheckout} />);
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
  expect(onCheckout).not.toHaveBeenCalled();
  committed = true;
  await act(async () => finish({ request: { ...pending, status: 'FULFILLED' }, loan }));
  await waitFor(() => expect(onCheckout).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('No pending requests.')).toBeVisible();
});

it('keeps a pending return single-flight across navigation and refreshes only after confirmation', async () => {
  let finish!: (value: unknown) => void;
  let committed = false;
  const onReturned = vi.fn();
  api.request.mockImplementation((path: string, options?: { body?: unknown }) => {
    if (options?.body) return new Promise(resolve => { finish = resolve; });
    return Promise.resolve({ items: path === '/custodian/loans' && !committed ? [loan] : [] });
  });
  const view = render(<CustodianWorkspace task="loans" onReturned={onReturned} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Return' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm return' }));
  view.rerender(<CustodianWorkspace task="requests" onReturned={onReturned} />);
  view.rerender(<CustodianWorkspace task="loans" onReturned={onReturned} />);
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
  expect(onReturned).not.toHaveBeenCalled();
  committed = true;
  await act(async () => finish({ ...loan, returnedAt: '2026-12-01T00:00:00Z' }));
  await waitFor(() => expect(onReturned).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('No active Loans.')).toBeVisible();
});

it('ignores a delayed Requests response after navigation to Loans', async () => {
  let finish!: (value: unknown) => void;
  api.request.mockImplementation((path: string) => path.startsWith('/custodian/borrow-requests')
    ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ items: [loan] }));
  const view = render(<CustodianWorkspace task="requests" />);
  expect(screen.getByText('Loading Custodian records...')).toBeVisible();
  view.rerender(<CustodianWorkspace task="loans" />);
  expect(await screen.findByText('Loan ID: loan-1')).toBeVisible();
  await act(async () => finish({ items: [pending] }));
  expect(screen.getByText('Loan ID: loan-1')).toBeVisible();
  expect(screen.queryByText('Request ID: request-1')).not.toBeInTheDocument();
});

it('opens an accessible checkout confirmation with the safe action focused', async () => {
  api.request.mockImplementation(async (path: string) => ({ items: path.startsWith('/custodian/borrow-requests') ? [pending] : [] }));
  render(<CustodianWorkspace task="requests" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Checkout' }));
  const dialog = screen.getByRole('dialog', { name: /checkout/i });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
});

it.each(['checkout', 'return'] as const)('%s dialog traps focus, isolates background and restores the trigger on Escape', async kind => {
  const user = userEvent.setup();
  api.request.mockImplementation(async (path: string) => ({ items: path.startsWith('/custodian/borrow-requests') ? [pending] : path === '/custodian/loans' ? [loan] : [] }));
  render(<CustodianWorkspace task={kind === 'checkout' ? 'requests' : 'loans'} />);
  const trigger = await screen.findByRole('button', { name: kind === 'checkout' ? 'Checkout' : 'Return' });
  await user.click(trigger);
  const dialog = screen.getByRole('dialog', { name: new RegExp(kind, 'i') });
  const safe = within(dialog).getByRole('button', { name: 'Cancel' });
  const confirm = within(dialog).getByRole('button', { name: new RegExp('Confirm ' + kind, 'i') });
  expect(safe).toHaveFocus();
  expect(screen.getByText('Refresh records').closest('[inert]')).not.toBeNull();
  await user.tab(); expect(confirm).toHaveFocus();
  await user.tab({ shift: true }); expect(safe).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: kind === 'checkout' ? 'Checkout' : 'Return' })).toHaveFocus();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(0);
});

it('isolates only a visible dialog and releases background focus when hidden', () => {
  const cancel = vi.fn();
  const content = (visible: boolean) => <><button>Background action</button><CheckoutDialog label="Review checkout" visible={visible} onCancel={cancel}><button data-safe-action>Cancel</button></CheckoutDialog></>;
  const view = render(content(false));
  expect(document.querySelector('[inert]')).toBeNull();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  view.rerender(content(true));
  expect(screen.getByRole('button', { name: 'Background action' }).closest('[inert]')).not.toBeNull();
  view.rerender(content(false));
  expect(document.querySelector('[inert]')).toBeNull();
  const background = screen.getByRole('button', { name: 'Background action' });
  background.focus();
  expect(background).toHaveFocus();
  expect(background.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }))).toBe(true);
  expect(cancel).not.toHaveBeenCalled();
});
