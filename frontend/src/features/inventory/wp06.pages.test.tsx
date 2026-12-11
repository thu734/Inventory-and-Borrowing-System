import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../../lib/api-client';
import { InventoryAdministration } from './InventoryAdministration';

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', async original => ({ ...(await original<typeof import('../../lib/api-client')>()), request: api.request }));
vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ session: { csrfToken: 'csrf' }, retry: vi.fn() }) }));
const model = { id: 'model-1', name: 'Camera', category: 'Media', description: null };
const asset = { id: 'asset-1', assetCode: 'CAM-1', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: true };
beforeEach(() => {
  api.request.mockReset();
  api.request.mockImplementation(async (path: string, options?: { body?: unknown }) => {
    if (options?.body) return {};
    return { items: path === '/equipment-models' ? [model] : [asset] };
  });
});
it('presents a dedicated Asset list without embedded forms or Model list', async () => {
  render(<InventoryAdministration active page={{ kind: 'assets' }} />);
  expect(await screen.findByText('CAM-1')).toBeVisible();
  expect(screen.queryByRole('form', { name: 'Register Asset' })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Equipment Models' })).not.toBeInTheDocument();
});
it('submits a dedicated Model creation and returns through the supplied navigation callback', async () => {
  const navigate = vi.fn();
  render(<InventoryAdministration active page={{ kind: 'model-new' }} onNavigate={navigate} />);
  const form = await screen.findByRole('form', { name: 'Create Model' });
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Create Model' })).toBeEnabled());
  fireEvent.change(within(form).getByLabelText('Model name'), { target: { value: 'Tripod' } });
  fireEvent.change(within(form).getByLabelText('Category'), { target: { value: 'Media' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Create Model' }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith({ kind: 'models' }));
  expect(api.request).toHaveBeenCalledWith('/equipment-models', expect.objectContaining({ body: { name: 'Tripod', category: 'Media' }, csrf: 'csrf' }));
});
it('edits only changed Model fields and preserves omitted description', async () => {
  const navigate = vi.fn();
  render(<InventoryAdministration active page={{ kind: 'model-edit', id: model.id }} onNavigate={navigate} />);
  const form = await screen.findByRole('form', { name: 'Edit Model' });
  fireEvent.change(within(form).getByLabelText('Category'), { target: { value: 'Video' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Save Model' }));
  await waitFor(() => expect(navigate).toHaveBeenCalledWith({ kind: 'models' }));
  expect(api.request).toHaveBeenCalledWith('/equipment-models/model-1', expect.objectContaining({ method: 'PATCH', body: { category: 'Video' } }));
});
it('keeps a failed write on the form without success navigation', async () => {
  api.request.mockImplementation(async (path: string, options?: { body?: unknown }) => {
    if (options?.body) throw new Error('Network unavailable');
    return { items: path === '/equipment-models' ? [model] : [asset] };
  });
  const navigate = vi.fn();
  render(<InventoryAdministration active page={{ kind: 'model-new' }} onNavigate={navigate} />);
  const form = await screen.findByRole('form', { name: 'Create Model' });
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Create Model' })).toBeEnabled());
  fireEvent.change(within(form).getByLabelText('Model name'), { target: { value: 'Tripod' } });
  fireEvent.change(within(form).getByLabelText('Category'), { target: { value: 'Media' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Create Model' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('uncertain');
  expect(navigate).not.toHaveBeenCalled();
  expect(within(form).getByRole('button', { name: 'Create Model' })).toBeDisabled();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
});
it('preserves an unsaved Model edit across page navigation', async () => {
  const view = render(<InventoryAdministration active page={{ kind: 'model-edit', id: model.id }} />);
  const form = await screen.findByRole('form', { name: 'Edit Model' });
  fireEvent.change(within(form).getByLabelText('Category'), { target: { value: 'Draft category' } });
  view.rerender(<InventoryAdministration active page={{ kind: 'models' }} />);
  view.rerender(<InventoryAdministration active page={{ kind: 'model-edit', id: model.id }} />);
  expect(within(await screen.findByRole('form', { name: 'Edit Model' })).getByLabelText('Category')).toHaveValue('Draft category');
});

it.each(['model', 'asset'] as const)('retains each %s draft when editing another record and leaving Inventory', async kind => {
  const secondModel = { ...model, id: 'model-2', name: 'Tripod' };
  const secondAsset = { ...asset, id: 'asset-2', assetCode: 'CAM-2' };
  api.request.mockImplementation(async (path: string) => ({ items: path === '/equipment-models' ? [model, secondModel] : [asset, secondAsset] }));
  const first = kind === 'model' ? model.id : asset.id;
  const second = kind === 'model' ? secondModel.id : secondAsset.id;
  const formName = kind === 'model' ? 'Edit Model' : 'Edit Asset';
  const label = kind === 'model' ? 'Category' : 'Serviceability';
  const firstValue = kind === 'model' ? 'Draft category' : 'MAINTENANCE';
  const secondValue = kind === 'model' ? 'Second draft' : 'RETIRED';
  const view = render(<InventoryAdministration active page={{ kind: `${kind}-edit`, id: first }} />);
  fireEvent.change(within(await screen.findByRole('form', { name: formName })).getByLabelText(label), { target: { value: firstValue } });
  view.rerender(<InventoryAdministration active page={{ kind: kind === 'model' ? 'models' : 'assets' }} />);
  view.rerender(<InventoryAdministration active page={{ kind: `${kind}-edit`, id: second }} />);
  fireEvent.change(within(await screen.findByRole('form', { name: formName })).getByLabelText(label), { target: { value: secondValue } });
  view.rerender(<InventoryAdministration active visible={false} />);
  view.rerender(<InventoryAdministration active page={{ kind: `${kind}-edit`, id: first }} />);
  expect(within(await screen.findByRole('form', { name: formName })).getByLabelText(label)).toHaveValue(firstValue);
  view.rerender(<InventoryAdministration active page={{ kind: `${kind}-edit`, id: second }} />);
  expect(within(await screen.findByRole('form', { name: formName })).getByLabelText(label)).toHaveValue(secondValue);
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(0);
});

it.each(['task departure', 'another inventory page', 'departure and re-entry'] as const)('does not redirect a delayed save after %s, while retaining success and invalidation', async destination => {
  let finish!: (value: unknown) => void;
  api.request.mockImplementation((path: string, options?: { body?: unknown }) => options?.body
    ? new Promise(resolve => { finish = resolve; })
    : Promise.resolve({ items: path === '/equipment-models' ? [model] : [asset] }));
  const navigate = vi.fn(), changed = vi.fn();
  const view = render(<InventoryAdministration active page={{ kind: 'model-new' }} onNavigate={navigate} onChanged={changed} />);
  const form = screen.getByRole('form', { name: 'Create Model' });
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Create Model' })).toBeEnabled());
  fireEvent.change(within(form).getByLabelText('Model name'), { target: { value: 'Tripod' } });
  fireEvent.change(within(form).getByLabelText('Category'), { target: { value: 'Media' } });
  fireEvent.click(within(form).getByRole('button', { name: 'Create Model' }));
  view.rerender(<InventoryAdministration active visible={destination === 'another inventory page'} page={{ kind: 'assets' }} onNavigate={navigate} onChanged={changed} />);
  if (destination === 'departure and re-entry') view.rerender(<InventoryAdministration active page={{ kind: 'model-new' }} onNavigate={navigate} onChanged={changed} />);
  await act(async () => finish({}));
  expect(navigate).not.toHaveBeenCalled();
  expect(changed).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Inventory saved.')).toBeInTheDocument();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
  expect(api.request.mock.calls.filter(([path, options]) => path === '/assets' && !options?.body)).toHaveLength(2);
});

it.each(['list', 'edit'] as const)('opens a safe retirement modal from the %s and preserves the submitted draft after Escape', async entry => {
  const user = userEvent.setup();
  render(<InventoryAdministration active page={entry === 'list' ? { kind: 'assets' } : { kind: 'asset-edit', id: asset.id }} />);
  let trigger: HTMLElement;
  if (entry === 'list') trigger = await screen.findByRole('button', { name: 'Retire CAM-1' });
  else {
    const form = await screen.findByRole('form', { name: 'Edit Asset' });
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Save Asset' })).toBeEnabled());
    fireEvent.change(within(form).getByLabelText('Equipment Model'), { target: { value: model.id } });
    fireEvent.change(within(form).getByLabelText('Serviceability'), { target: { value: 'RETIRED' } });
    trigger = within(form).getByRole('button', { name: 'Save Asset' });
  }
  await user.click(trigger);
  const dialog = screen.getByRole('dialog', { name: 'Retire CAM-1?' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(dialog).toHaveTextContent('Camera');
  expect(dialog).toHaveTextContent('Historical records will be retained');
  const safe = within(dialog).getByRole('button', { name: 'Keep Asset' });
  const confirm = within(dialog).getByRole('button', { name: 'Confirm retirement' });
  expect(safe).toHaveFocus();
  await user.tab({ shift: true }); expect(confirm).toHaveFocus();
  await user.tab(); expect(safe).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Refresh Inventory', hidden: true })).toHaveAttribute('inert');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Refresh Inventory' })).not.toHaveAttribute('inert');
  if (entry === 'edit') {
    const form = screen.getByRole('form', { name: 'Edit Asset' });
    expect(within(form).getByLabelText('Equipment Model')).toHaveValue(model.id);
    expect(within(form).getByLabelText('Serviceability')).toHaveValue('RETIRED');
  }
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(0);
});

it('submits the complete edit retirement draft once, blocks pending dismissal and focuses completion feedback', async () => {
  const user = userEvent.setup(), navigate = vi.fn();
  let finish!: (value: unknown) => void;
  api.request.mockImplementation((path, options) => options?.body
    ? new Promise(resolve => { finish = resolve; })
    : Promise.resolve({ items: path === '/equipment-models' ? [model] : [asset] }));
  render(<InventoryAdministration active page={{ kind: 'asset-edit', id: asset.id }} onNavigate={navigate} />);
  const form = await screen.findByRole('form', { name: 'Edit Asset' });
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Save Asset' })).toBeEnabled());
  fireEvent.change(within(form).getByLabelText('Equipment Model'), { target: { value: model.id } });
  fireEvent.change(within(form).getByLabelText('Serviceability'), { target: { value: 'RETIRED' } });
  await user.click(within(form).getByRole('button', { name: 'Save Asset' }));
  await user.click(screen.getByRole('button', { name: 'Confirm retirement' }));
  expect(screen.getByRole('button', { name: 'Retiring…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Keep Asset' })).toBeDisabled();
  await user.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
  expect(api.request).toHaveBeenCalledWith('/assets/asset-1', expect.objectContaining({ method: 'PATCH', body: { equipmentModelId: model.id, serviceability: 'RETIRED' } }));
  await act(async () => finish({}));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveFocus();
  expect(navigate).toHaveBeenCalledWith({ kind: 'assets' });
});

it.each([409, 0] as const)('makes a retirement failure %s reachable outside the modal and preserves recovery', async code => {
  api.request.mockImplementation(async (path, options) => {
    if (options?.body) throw new ApiError(code, code === 409 ? 'An active Loan prevents retirement.' : 'Cannot reach server');
    return { items: path === '/equipment-models' ? [model] : [asset] };
  });
  render(<InventoryAdministration active page={{ kind: 'assets' }} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retire CAM-1' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm retirement' }));
  const error = await screen.findByRole('alert');
  expect(error).toHaveFocus();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(error).toHaveTextContent(code === 409 ? 'active Loan' : 'uncertain');
  const trigger = screen.getByRole('button', { name: 'Retire CAM-1' });
  if (code === 0) {
    expect(trigger).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh Inventory' }));
    await waitFor(() => expect(trigger).toBeEnabled());
  } else expect(trigger).toBeEnabled();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(1);
});

it('releases modal inertness on route or task departure without sending a mutation', async () => {
  const view = render(<InventoryAdministration active page={{ kind: 'assets' }} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retire CAM-1' }));
  expect(screen.getByRole('dialog')).toBeVisible();
  view.rerender(<InventoryAdministration active page={{ kind: 'models' }} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Refresh Inventory' })).not.toHaveAttribute('inert');
  view.rerender(<InventoryAdministration active page={{ kind: 'assets' }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Retire CAM-1' }));
  view.rerender(<InventoryAdministration active visible={false} page={{ kind: 'assets' }} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.request.mock.calls.filter(([, options]) => options?.body)).toHaveLength(0);
});
