import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth/AuthProvider';
import { App } from '../../app/App';

const id = '31f81203-9156-4be0-8488-e72fdc734301';
const asset = { id, assetCode: 'FOCUS-1', modelName: 'Camera', category: 'Media', serviceability: 'SERVICEABLE', available: true };
const reply = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 });
afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); });

it('opens selected equipment as a focused detail page using its UUID', async () => {
  window.history.replaceState(null, '', `/#/equipment/${id}`);
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path.endsWith('/auth/me')) return reply({ user: { id: 'borrower', displayName: 'Borrower', role: 'BORROWER' }, csrfToken: 'csrf' });
    if (path === `/api/v1/assets/${id}`) return reply(asset);
    if (path === '/api/v1/assets') return reply({ items: [asset] });
    throw new Error(`Unexpected read: ${path}`);
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><App /></AuthProvider>);
  await waitFor(() => expect(fetcher).toHaveBeenCalledWith(`/api/v1/assets/${id}`, expect.anything()));
  expect((await screen.findAllByText('FOCUS-1')).length).toBeGreaterThan(0);
  expect(screen.queryByRole('search', { name: '' })).not.toBeInTheDocument();
});
