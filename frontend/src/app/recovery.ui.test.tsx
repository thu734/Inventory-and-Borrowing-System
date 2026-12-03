import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { OperationNotice } from './OperationNotice';
import { getOperations, setOperationScope, startOperation } from './operations';
import { AuthProvider } from '../features/auth/AuthProvider';
afterEach(() => { vi.unstubAllGlobals(); setOperationScope(''); });
it('reconciles an uncertain Asset create using actual DTO fields and authorized Model references, never another write', async () => {
  setOperationScope('custodian-session');
  startOperation('/assets', { assetCode: 'SAVED', equipmentModelId: 'model-id', serviceability: 'SERVICEABLE' })!('uncertain');
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    expect(init?.method).toBe('GET');
    if (String(input).endsWith('/auth/me')) return new Response(JSON.stringify({ data: { user: { id: 'custodian', displayName: 'Custodian', role: 'CUSTODIAN' }, csrfToken: 'csrf' } }));
    return new Response(JSON.stringify({ data: { items: String(input).endsWith('/equipment-models')
      ? [{ id: 'model-id', name: 'Saved model', category: 'Lab' }]
      : [{ id: 'asset-id', assetCode: 'SAVED', modelName: 'Saved model', category: 'Lab', serviceability: 'SERVICEABLE' }] } }));
  });
  vi.stubGlobal('fetch', fetcher);
  render(<AuthProvider><OperationNotice operations={getOperations()} /></AuthProvider>);
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Check saved outcome' })));
  expect(await screen.findByText(/matching saved outcome was confirmed/)).toBeVisible();
  expect(getOperations()).toEqual([]);
  expect(fetcher.mock.calls.filter(([input]) => !String(input).endsWith('/auth/me'))).toHaveLength(2);
});
