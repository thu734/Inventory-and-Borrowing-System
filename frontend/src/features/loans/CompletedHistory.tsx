import { useEffect, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import { formatBangkok } from './LoanTiming';

interface HistoryItem {
  id: string; borrowRequestId: string;
  asset: { id: string; assetCode: string; modelName: string; category: string };
  checkedOutAt: string; dueAt: string; returnedAt: string; returnedLate: boolean;
  checkedOutBy: { id: string; displayName: string }; returnedBy: { id: string; displayName: string } | null;
  borrower?: { id: string; displayName: string };
}

export function CompletedHistory({ role, refreshVersion = 0, active = true }: { role: 'BORROWER' | 'CUSTODIAN'; refreshVersion?: number; active?: boolean }) {
  const { retry } = useAuth();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) return;
    let current = true;
    setLoading(true); setError('');
    request<{ items: HistoryItem[] }>(role === 'BORROWER' ? '/me/loan-history' : '/custodian/loan-history')
      .then(data => { if (current) setItems(data.items); })
      .catch((e: unknown) => {
        if (!current) return;
        if (e instanceof ApiError && e.status === 401) retry();
        setError(e instanceof Error ? e.message : 'Unable to load history.');
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [role, refreshVersion, attempt, active]);
  return <section aria-label="Completed Loan history" style={{ minWidth: 0 }}>
    <h3>Completed History</h3>
    <button type="button" onClick={() => setAttempt(value => value + 1)}>Refresh history</button>
    {loading && <p role="status" aria-label="History loading">Loading completed history…</p>}
    {error && <div><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>Retry history</button></div>}
    {!loading && !error && (items.length === 0 ? <p>No completed Loans.</p> :
      <div role="region" aria-label="Scroll completed history" tabIndex={0} style={{ overflowX: 'auto' }}><table aria-label="Completed History">
        <thead><tr><th scope="col">Asset code</th><th scope="col">Model</th><th scope="col">Category</th>
          {role === 'CUSTODIAN' && <th scope="col">Borrower</th>}
          <th scope="col">Checked out (Bangkok time)</th><th scope="col">Due (Bangkok time)</th>
          <th scope="col">Returned (Bangkok time)</th><th scope="col">Return status</th>
          <th scope="col">Checked out by</th><th scope="col">Returned by</th><th scope="col">Identifiers</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}>
          <td>{item.asset.assetCode}</td><td>{item.asset.modelName}</td><td>{item.asset.category}</td>
          {role === 'CUSTODIAN' && <td>{item.borrower ? `${item.borrower.displayName} (${item.borrower.id})` : 'Unavailable'}</td>}
          <td><time dateTime={item.checkedOutAt}>{formatBangkok(item.checkedOutAt)}</time></td>
          <td><time dateTime={item.dueAt}>{formatBangkok(item.dueAt)}</time></td>
          <td><time dateTime={item.returnedAt}>{formatBangkok(item.returnedAt)}</time></td>
          <td>{item.returnedLate ? 'Late' : 'On time'}</td><td>{item.checkedOutBy.displayName} ({item.checkedOutBy.id})</td><td>{item.returnedBy ? `${item.returnedBy.displayName} (${item.returnedBy.id})` : 'Return Custodian not recorded'}</td>
          <td><details><summary>Record identifiers</summary><p>Loan ID: {item.id}</p><p>Request ID: {item.borrowRequestId}</p><p>Asset ID: {item.asset.id}</p><p>Checkout Custodian ID: {item.checkedOutBy.id}</p>{item.returnedBy && <p>Return Custodian ID: {item.returnedBy.id}</p>}{role === 'CUSTODIAN' && item.borrower && <p>Borrower ID: {item.borrower.id}</p>}</details></td>
        </tr>)}</tbody>
      </table></div>)}
  </section>;
}
