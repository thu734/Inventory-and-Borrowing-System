import { afterEach, it, expect, vi } from 'vitest';
import { request } from './api-client';
afterEach(() => vi.unstubAllGlobals());
it('F-07 PATCH transport preserves JSON, session credentials and CSRF; existing POST/GET defaults remain', async () => {
  const fetcher = vi.fn(
    async (_url: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ data: { id: 'ok' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      })
  );
  vi.stubGlobal('fetch', fetcher);
  await request('/assets/id', {
    method: 'PATCH',
    body: { serviceability: 'MAINTENANCE' },
    csrf: 'synthetic-csrf'
  });
  expect(fetcher).toHaveBeenLastCalledWith(
    '/api/v1/assets/id',
    expect.objectContaining({
      method: 'PATCH',
      credentials: 'same-origin',
      body: JSON.stringify({ serviceability: 'MAINTENANCE' }),
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': 'synthetic-csrf'
      }
    })
  );
  await request('/assets', { body: {}, csrf: 'synthetic-csrf' });
  expect(fetcher.mock.calls.at(-1)?.[1]).toMatchObject({ method: 'POST' });
  await request('/assets');
  expect(fetcher.mock.calls.at(-1)?.[1]).toMatchObject({ method: 'GET' });
});
