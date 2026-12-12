import { useEffect, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import '../borrowing/records.css';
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
  return <section className="bb-records completed-history" aria-label="Completed Loan history" style={{ minWidth: 0 }}>
    <div className="bb-record-toolbar"><p>Returned equipment, checkout and return records.</p>
    <button type="button" className="secondary-button" onClick={() => setAttempt(value => value + 1)}>Refresh history</button></div>
    {loading && <p role="status" aria-label="History loading">Loading completed history…</p>}
    {error && <div><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>Retry history</button></div>}
    {!loading && !error && (items.length === 0 ? <p>No completed Loans.</p> :
      <div role="region" aria-label="Scroll completed history" tabIndex={0} style={{ minWidth:0, maxWidth:'100%' }}><table aria-label="Completed History" data-role={role}>
        <thead><tr><th scope="col">Equipment</th>{role === 'CUSTODIAN' && <th scope="col">Borrower</th>}<th scope="col">Checked out (Bangkok time)</th><th scope="col">Due (Bangkok time)</th><th scope="col">Returned (Bangkok time)</th><th scope="col">Return status</th><th scope="col">Custodians and identifiers</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}>
          <td><span className="bb-cell-label" aria-hidden="true">Equipment</span><div><strong>{item.asset.modelName}</strong><p>{item.asset.assetCode}</p><small>{item.asset.category}</small></div></td>
          {role === 'CUSTODIAN' && <td><span className="bb-cell-label" aria-hidden="true">Borrower</span><span>{item.borrower?.displayName ?? 'Unavailable'}</span></td>}
          <td><span className="bb-cell-label" aria-hidden="true">Checked out (Bangkok time)</span><time dateTime={item.checkedOutAt}>{formatBangkok(item.checkedOutAt)}</time></td>
          <td><span className="bb-cell-label" aria-hidden="true">Due (Bangkok time)</span><time dateTime={item.dueAt}>{formatBangkok(item.dueAt)}</time></td>
          <td><span className="bb-cell-label" aria-hidden="true">Returned (Bangkok time)</span><time dateTime={item.returnedAt}>{formatBangkok(item.returnedAt)}</time></td>
          <td><span className="bb-cell-label" aria-hidden="true">Return status</span><span className={`wp05-badge ${item.returnedLate ? 'overdue' : 'available'}`}>{item.returnedLate ? 'Late' : 'On time'}</span></td>
          <td><span className="bb-cell-label" aria-hidden="true">Custodians</span><div><small>Checkout</small><span>{item.checkedOutBy.displayName}</span><small>Return</small><span>{item.returnedBy?.displayName ?? 'Return Custodian not recorded'}</span>
            <details className="record-identifiers"><summary>Record identifiers</summary><dl>
              <div><dt>Loan ID</dt><dd>{item.id}</dd></div><div><dt>Request ID</dt><dd>{item.borrowRequestId}</dd></div><div><dt>Asset ID</dt><dd>{item.asset.id}</dd></div>
              <div><dt>Checkout Custodian ID</dt><dd>{item.checkedOutBy.id}</dd></div>{item.returnedBy && <div><dt>Return Custodian ID</dt><dd>{item.returnedBy.id}</dd></div>}
              {role === 'CUSTODIAN' && item.borrower && <div><dt>Borrower ID</dt><dd>{item.borrower.id}</dd></div>}
            </dl></details></div></td>
        </tr>)}</tbody>
      </table><p className="bb-record-count">{items.length} records · Completed Loans only</p></div>)}
  </section>;
}
