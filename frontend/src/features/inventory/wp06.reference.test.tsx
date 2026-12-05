import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { InventoryAdministration } from './InventoryAdministration';

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', async (original) => ({
  ...(await original<typeof import('../../lib/api-client')>()), request: api.request
}));
vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ session: { csrfToken: 'csrf' }, retry: vi.fn() })
}));

it('prevents Asset creation when Model reference data failed to load', async () => {
  api.request.mockImplementation(async (path: string) => {
    if (path === '/equipment-models') throw new Error('Models unavailable');
    return { items: [] };
  });
  render(<InventoryAdministration active />);
  await screen.findByRole('alert');
  const form = screen.getByRole('form', { name: 'Register Asset' });
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Register Asset' })).toBeDisabled());
  api.request.mockResolvedValue({ items: [] });
  fireEvent.click(screen.getByRole('button', { name: 'Refresh Inventory' }));
  await waitFor(() => expect(within(form).getByRole('button', { name: 'Register Asset' })).toBeEnabled());
});
