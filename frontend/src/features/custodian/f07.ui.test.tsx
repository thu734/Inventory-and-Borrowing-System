import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntegratedFeatures as App } from '../../test/IntegratedFeatures';
import { ApiError } from '../../lib/api-client';
const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  retry: vi.fn(),
  role: 'CUSTODIAN'
}));
vi.mock('../../lib/api-client', async (original) => ({
  ...(await original<typeof import('../../lib/api-client')>()),
  request: mocks.request
}));
vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({
    session: {
      user: { id: 'c', displayName: 'Custodian', role: mocks.role },
      csrfToken: 'csrf'
    },
    loading: false,
    error: '',
    logout: vi.fn(),
    retry: mocks.retry
  })
}));
const model = {
  id: '31f81203-9156-4be0-8488-e72fdc734301',
  name: 'Camera',
  category: 'Media',
  description: null
};
const asset = {
  id: '41f81203-9156-4be0-8488-e72fdc734301',
  assetCode: 'TAG',
  modelName: 'Camera',
  category: 'Media',
  serviceability: 'SERVICEABLE',
  available: true
};
let models: (typeof model)[], assets: (typeof asset)[];
beforeEach(() => {
  models = [{ ...model }];
  assets = [{ ...asset }];
  mocks.role = 'CUSTODIAN';
  mocks.request.mockReset();
  mocks.retry.mockReset();
  mocks.request.mockImplementation(
    async (path: string, options?: { body?: object; method?: string }) => {
      if (options?.body) {
        if (path === '/equipment-models') {
          const value = { ...model, ...options.body };
          models.push(value);
          return value;
        }
        if (path === `/equipment-models/${model.id}`) {
          models = [{ ...models[0]!, ...options.body }];
          return models[0];
        }
        if (path === '/assets') {
          const value = {
            ...asset,
            ...options.body,
            assetCode: (options.body as { assetCode: string }).assetCode.trim()
          };
          assets.push(value);
          return value;
        }
        if (path === `/assets/${asset.id}`) {
          assets = [{ ...assets[0]!, ...options.body, available: false }];
          return assets[0];
        }
      }
      if (path === '/equipment-models') return { items: models };
      if (path === '/assets') return { items: assets };
      return { items: [] };
    }
  );
});
afterEach(() => {
  window.location.hash = '';
});
const inventory = () => screen.getByRole('region', { name: 'Inventory Administration' });
async function open() {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Manage Inventory' }));
  await within(inventory()).findByRole('button', { name: 'Edit Model Camera' });
  return inventory();
}
describe('F-07 Inventory UI contract', () => {
  it('TEST-F07-01/13: distinct identities and keyboard Manage Inventory entry preserve the hash', async () => {
    window.location.hash = '#unchanged';
    render(<App />);
    const entry = screen.getByRole('button', { name: 'Manage Inventory' });
    entry.focus();
    await userEvent.setup().keyboard('{Enter}');
    const heading = await screen.findByRole('heading', {
      name: 'Inventory Administration'
    });
    expect(heading).toHaveFocus();
    expect(window.location.hash).toBe('#unchanged');
    expect(
      await within(inventory()).findByRole('button', {
        name: 'Edit Asset TAG'
      })
    ).toBeVisible();
    expect(
      within(
        within(inventory()).getByRole('button', { name: 'Edit Asset TAG' }).closest('li')!
      ).getByText('SERVICEABLE')
    ).toBeVisible();
  });
  it('TEST-F07-02/13: create Model, preserve case and send session CSRF', async () => {
    const region = await open();
    const form = within(region).getByRole('form', { name: 'Create Model' });
    fireEvent.change(within(form).getByLabelText('Model name'), {
      target: { value: 'Tripod' }
    });
    fireEvent.change(within(form).getByLabelText('Category'), {
      target: { value: 'Media' }
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Create Model' }));
    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        '/equipment-models',
        expect.objectContaining({
          body: { name: 'Tripod', category: 'Media' },
          csrf: 'csrf'
        })
      )
    );
    expect(await within(region).findByRole('button', { name: 'Edit Model Tripod' })).toBeVisible();
  });
  it('TEST-F07-03/15: register Asset and refresh mounted catalog only after confirmation', async () => {
    const region = await open();
    let finish!: (value: typeof asset) => void;
    mocks.request.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const form = within(region).getByRole('form', { name: 'Register Asset' });
    fireEvent.change(within(form).getByLabelText('Equipment Model'), {
      target: { value: model.id }
    });
    fireEvent.change(within(form).getByLabelText('Asset code'), {
      target: { value: 'NEW' }
    });
    const reads = mocks.request.mock.calls.filter(([p]) => p === '/assets').length;
    fireEvent.click(within(form).getByRole('button', { name: 'Register Asset' }));
    expect(within(form).getByRole('button', { name: /Registering/ })).toBeDisabled();
    expect(mocks.request.mock.calls.filter(([p]) => p === '/assets')).toHaveLength(reads + 1);
    assets.push({ ...asset, id: 'new', assetCode: 'NEW' });
    finish(assets[1]!);
    expect(await screen.findByRole('button', { name: 'Edit Asset NEW' })).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Equipment Catalog' })).toHaveTextContent('NEW')
    );
  });
  it('TEST-F07-02/03: PATCH only changed permitted fields; immutable code is not editable', async () => {
    const region = await open();
    fireEvent.click(within(region).getByRole('button', { name: 'Edit Model Camera' }));
    let form = within(region).getByRole('form', { name: 'Edit Model' });
    fireEvent.change(within(form).getByLabelText('Model name'), {
      target: { value: 'New camera' }
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save Model' }));
    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        `/equipment-models/${model.id}`,
        expect.objectContaining({
          method: 'PATCH',
          body: { name: 'New camera' }
        })
      )
    );
    fireEvent.click(within(region).getByRole('button', { name: 'Edit Asset TAG' }));
    form = within(region).getByRole('form', { name: 'Edit Asset' });
    expect(within(form).queryByRole('textbox', { name: 'Asset code' })).not.toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText('Serviceability'), {
      target: { value: 'MAINTENANCE' }
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Save Asset' }));
    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        `/assets/${asset.id}`,
        expect.objectContaining({
          method: 'PATCH',
          body: { serviceability: 'MAINTENANCE' }
        })
      )
    );
  });
  it('TEST-F07-13: invalid trimmed fields show inline errors without writes', async () => {
    const region = await open();
    const form = within(region).getByRole('form', { name: 'Create Model' });
    fireEvent.change(within(form).getByLabelText('Model name'), {
      target: { value: ' '.repeat(3) }
    });
    fireEvent.change(within(form).getByLabelText('Category'), {
      target: { value: 'Media' }
    });
    fireEvent.submit(form);
    expect(await within(form).findByText(/Model name must/)).toBeVisible();
    expect(mocks.request.mock.calls.filter(([, o]) => o?.body)).toHaveLength(0);
  });
  it('TEST-F07-14: conflict preserves entered form and gives actionable feedback', async () => {
    const region = await open();
    mocks.request.mockRejectedValueOnce(new ApiError(409, 'This Model already exists.'));
    const form = within(region).getByRole('form', { name: 'Create Model' });
    fireEvent.change(within(form).getByLabelText('Model name'), {
      target: { value: 'Camera' }
    });
    fireEvent.change(within(form).getByLabelText('Category'), {
      target: { value: 'Media' }
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Create Model' }));
    expect(await within(region).findByRole('alert')).toHaveTextContent('already exists');
    expect(within(form).getByLabelText('Model name')).toHaveValue('Camera');
    expect(within(form).getByRole('button', { name: 'Create Model' })).toBeEnabled();
  });
  it('TEST-F07-08/14: retirement confirmation names Asset and blocked retirement preserves state', async () => {
    const region = await open();
    fireEvent.click(within(region).getByRole('button', { name: 'Retire TAG' }));
    const confirm = within(region).getByRole('button', {
      name: 'Confirm retirement'
    });
    expect(within(region).getByRole('button', { name: 'Keep Asset' })).toHaveFocus();
    expect(within(region).getByRole('dialog', { name: /Retire TAG/ })).toHaveTextContent('Camera');
    expect(mocks.request.mock.calls.filter(([, o]) => o?.body)).toHaveLength(0);
    mocks.request.mockRejectedValueOnce(new ApiError(409, 'An active Loan prevents retirement.'));
    fireEvent.click(confirm);
    expect(await within(region).findByRole('alert')).toHaveTextContent('active Loan');
    expect(
      within(
        within(region).getByRole('button', { name: 'Edit Asset TAG' }).closest('li')!
      ).getByText('SERVICEABLE')
    ).toBeVisible();
  });
  it('TEST-F07-14: uncertain mutation blocks resubmission until explicit reconciliation', async () => {
    const region = await open();
    fireEvent.click(within(region).getByRole('button', { name: 'Retire TAG' }));
    mocks.request.mockRejectedValueOnce(new ApiError(0, 'Cannot reach server'));
    fireEvent.click(within(region).getByRole('button', { name: 'Confirm retirement' }));
    expect(await within(region).findByRole('alert')).toHaveTextContent(/uncertain/i);
    expect(within(region).getByRole('button', { name: 'Retire TAG' })).toBeDisabled();
    fireEvent.click(within(region).getByRole('button', { name: 'Refresh Inventory' }));
    await waitFor(() =>
      expect(within(region).getByRole('button', { name: 'Retire TAG' })).toBeEnabled()
    );
    expect(mocks.request.mock.calls.filter(([, o]) => o?.body)).toHaveLength(1);
  });
  it('TEST-F07-14: loading failure has retry; empty inventory remains usable', async () => {
    mocks.request.mockRejectedValueOnce(new Error('offline'));
    render(<App />); // Catalog may fail independently; inventory must support its own retry as well.
    mocks.request.mockRejectedValueOnce(new Error('inventory offline'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh Inventory' }));
    expect(await within(inventory()).findByRole('alert')).toHaveTextContent('offline');
    models = [];
    assets = [];
    fireEvent.click(within(inventory()).getByRole('button', { name: 'Refresh Inventory' }));
    expect(await within(inventory()).findByText('No Models yet.')).toBeVisible();
    expect(within(inventory()).getByRole('form', { name: 'Create Model' })).toBeVisible();
  });
  it('TEST-F07-07: Borrower has no Inventory entry', () => {
    mocks.role = 'BORROWER';
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Manage Inventory' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Inventory Administration' })
    ).not.toBeInTheDocument();
  });
});

describe('F-07 focused async and confirmation regression', () => {
  it('TEST-F07-13/15: keyboard retirement cancellation restores focus; confirmed retirement updates catalog', async () => {
    const region = await open();
    const user = userEvent.setup();
    const trigger = within(region).getByRole('button', { name: 'Retire TAG' });
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(within(region).getByRole('button', { name: 'Keep Asset' })).toHaveFocus();
    await user.tab();
    expect(within(region).getByRole('button', { name: 'Confirm retirement' })).toHaveFocus();
    await user.tab();
    expect(within(region).getByRole('button', { name: 'Keep Asset' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.tab();
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(within(region).getByText('RETIRED', { selector: 'p' })).toBeVisible()
    );
    expect(within(region).getByRole('button', { name: 'Retire TAG' })).toBeDisabled();
    await waitFor(() =>
      expect(
        within(screen.getByRole('region', { name: 'Equipment Catalog' })).getByText('Unavailable')
      ).toBeVisible()
    );
  });
  it('TEST-F07-14: older Inventory read cannot overwrite the committed mutation refresh', async () => {
    let old!: (value: { items: (typeof model)[] }) => void;
    let reads = 0;
    const base = mocks.request.getMockImplementation()!;
    mocks.request.mockImplementation(
      (path: string, options?: { body?: object; method?: string }) =>
        path === '/equipment-models' && !options?.body && ++reads === 1
          ? new Promise((resolve) => (old = resolve))
          : base(path, options)
    );
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh Inventory' }));
    fireEvent.click(screen.getByRole('button', { name: 'Manage Inventory' }));
    const region = inventory();
    await within(region).findByRole('button', { name: 'Edit Model Camera' });
    await waitFor(() =>
      expect(within(region).getByRole('button', { name: 'Edit Model Camera' })).toBeEnabled()
    );
    const form = within(region).getByRole('form', { name: 'Create Model' });
    fireEvent.change(within(form).getByLabelText('Model name'), {
      target: { value: 'New' }
    });
    fireEvent.change(within(form).getByLabelText('Category'), {
      target: { value: 'Media' }
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Create Model' }));
    expect(await within(region).findByRole('button', { name: 'Edit Model New' })).toBeVisible();
    await act(async () => old({ items: [{ ...model, name: 'Stale' }] }));
    expect(
      within(region).queryByRole('button', { name: 'Edit Model Stale' })
    ).not.toBeInTheDocument();
    expect(within(region).getByRole('button', { name: 'Edit Model New' })).toBeVisible();
  });
});
