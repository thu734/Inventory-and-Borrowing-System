import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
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
