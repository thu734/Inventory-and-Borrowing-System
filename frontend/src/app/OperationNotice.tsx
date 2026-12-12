import { useState } from 'react';
import { ApiError, request } from '../lib/api-client';
import { confirmOperation, getOperations, type Operation } from './operations';
import { Feedback } from '../components/Feedback';
import { useAuth } from '../features/auth/AuthProvider';
type Saved = { id: string; asset?: { id: string }; status?: string; [key: string]: unknown };
// Resolve only an independently observed matching outcome. Absence never proves a create failed.
export function OperationNotice({ operations, onRequestConfirmed }: { operations: Operation[]; onRequestConfirmed?: (row: Saved) => void }) {
  const { retry } = useAuth();
  const [checking, setChecking] = useState(false), [message, setMessage] = useState('');
  async function reconcile(operation: Operation) {
    setChecking(true); setMessage('');
    try {
      let matched = false;
      let savedRequest: Saved | undefined;
      if (operation.path === '/borrow-requests') {
        const data = await request<{ items: Saved[] }>('/me/borrow-requests');
        savedRequest = data.items.find(row => row.asset?.id === (operation.body as { assetId?: string }).assetId && row.status === 'PENDING');
        matched = !!savedRequest;
      } else if (operation.path.endsWith('/cancel')) {
        const detailPath = operation.path.slice(0, -7);
        const row = await request<Saved>(detailPath);
        matched = row.status === 'CANCELLED' && row.id === detailPath.split('/').at(-1);
        if (matched && detailPath.startsWith('/me/borrow-requests/')) savedRequest = row;
      } else if (operation.path.endsWith('/checkout')) {
        const row = await request<Saved>(operation.path.slice(0, -9)); matched = row.status === 'FULFILLED';
      } else if (operation.path.endsWith('/return')) {
        const id = operation.path.split('/').at(-2);
        const data = await request<{ items: Saved[] }>('/custodian/loan-history'); matched = data.items.some(row => row.id === id);
      } else if (operation.path.startsWith('/assets') || operation.path.startsWith('/equipment-models')) {
        const base = operation.path.startsWith('/assets') ? '/assets' : '/equipment-models';
        const id = operation.path.slice(base.length + 1);
        const data = await request<{ items: Saved[] }>(base);
        // AssetDTO intentionally omits equipmentModelId. Resolve the requested Model
        // through the authorized collection instead of inventing an Asset field.
        const modelId = (operation.body as { equipmentModelId?: string }).equipmentModelId;
        const model = base === '/assets' && modelId
          ? (await request<{ items: Saved[] }>('/equipment-models')).items.find(row => row.id === modelId) : undefined;
        matched = data.items.some(row => (!id || row.id === id) && Object.entries(operation.body).every(([key, value]) =>
          key === 'equipmentModelId' ? !!model && row.modelName === model.name && row.category === model.category : row[key] === value));
      }
      if (matched && getOperations().some(row => row.key === operation.key)) { if (savedRequest) onRequestConfirmed?.(savedRequest); confirmOperation(operation.key); setMessage('A matching saved outcome was confirmed. Refresh the affected task before another change.'); }
      else setMessage('The outcome is still uncertain. No change was repeated. Review the relevant records or sign out and seek assistance.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) retry();
      setMessage('The outcome could not be checked. Try the read again; no change was repeated.');
    }
    finally { setChecking(false); }
  }
  return <>{operations.map(operation => <Feedback key={operation.key} title={operation.state === 'pending' ? 'Change in progress' : 'Outcome needs review'} error={operation.state === 'uncertain'}>
    <p>{operation.state === 'pending' ? 'You can view other tasks. Wait for this change to finish before another change or signing out.' : 'The server may have saved this change. Navigation does not cancel it. Review authoritative records before another change; signing out does not undo it.'}</p>
    {operation.state === 'uncertain' && <button type="button" disabled={checking} onClick={() => void reconcile(operation)}>{checking ? 'Checking saved outcome…' : 'Check saved outcome'}</button>}
  </Feedback>)}{message && <p role="status">{message}</p>}</>;
}
