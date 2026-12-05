import { useEffect, useState } from 'react';
import { Feedback } from '../../components/Feedback';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import './reports.css';

export interface InventorySummary {
  totalAssets: number;
  availableAssets: number;
  activeLoans: number;
  overdueLoans: number;
  byCategory: { category: string; count: number }[];
  byServiceability: { SERVICEABLE: number; MAINTENANCE: number; RETIRED: number };
}
const serviceability = ['SERVICEABLE', 'MAINTENANCE', 'RETIRED'] as const;
const labels = { SERVICEABLE: 'Serviceable', MAINTENANCE: 'Maintenance', RETIRED: 'Retired' };
const totals = [['totalAssets', 'Total Assets'], ['availableAssets', 'Available Assets'], ['activeLoans', 'Active Loans'], ['overdueLoans', 'Overdue Loans']] as const;
function isSummary(value: InventorySummary): boolean {
  const count = (item: unknown) => Number.isSafeInteger(item) && (item as number) >= 0;
  return !!value && totals.every(([key]) => count(value[key]))
    && !!value.byServiceability && serviceability.every(key => count(value.byServiceability[key]))
    && Array.isArray(value.byCategory) && value.byCategory.every(row => !!row && typeof row.category === 'string' && count(row.count));
}

export function InventoryReport({ active, refreshVersion = 0 }: { active: boolean; refreshVersion?: number }) {
  const { retry } = useAuth();
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) { setSummary(null); return; }
    let current = true;
    setLoading(true); setError(''); setForbidden(false);
    request<InventorySummary>('/custodian/reports/inventory').then(value => {
      if (!current) return;
      if (!isSummary(value)) throw new Error('Incomplete report');
      setSummary(value);
    }).catch((failure: unknown) => {
      if (!current) return;
      if (failure instanceof ApiError && failure.status === 401) { setSummary(null); retry(); return; }
      if (failure instanceof ApiError && failure.status === 403) { setSummary(null); setForbidden(true); return; }
      setError('Unable to load the inventory report. Please try again.');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [active, refreshVersion, attempt]);
  return <section className="inventory-report" aria-label="Inventory report" aria-busy={loading}>
    <div className="report-toolbar"><p>Inventory and Loan summaries from the current saved state.</p>
      {!forbidden && <button type="button" className="bb-button-secondary" disabled={loading} onClick={() => setAttempt(value => value + 1)}>Refresh Reports</button>}
    </div>
    {loading && <p role="status">{summary ? 'Updating report…' : 'Loading report…'}</p>}
    {forbidden && <Feedback title="Access restricted" error><p>Reports are available to Custodians only.</p><a href="#/equipment">Back to Equipment</a></Feedback>}
    {error && <Feedback title="Report could not be loaded" error><p>{error}</p><button type="button" disabled={loading} onClick={() => setAttempt(value => value + 1)}>Retry report</button></Feedback>}
    {summary && <>
      {(loading || error) && <p className="report-stale">Showing the previous report; these values may be out of date.</p>}
      <dl className="report-totals">{totals.map(([key, label]) => <div key={key}><dt>{label}</dt><dd data-report-value={key}>{summary[key]}</dd></div>)}</dl>
      <div className="report-breakdowns">
        <section className="report-panel"><h2>Assets by category</h2>
          {summary.byCategory.length ? <table aria-label="Assets by category"><thead><tr><th scope="col">Category</th><th scope="col">Assets</th></tr></thead><tbody>{summary.byCategory.map(row => <tr key={row.category}><th scope="row">{row.category}</th><td>{row.count}</td></tr>)}</tbody></table> : <p>No categories.</p>}
        </section>
        <section className="report-panel"><h2>Assets by serviceability</h2><table aria-label="Assets by serviceability"><thead><tr><th scope="col">Serviceability</th><th scope="col">Assets</th></tr></thead><tbody>{serviceability.map(key => <tr key={key}><th scope="row">{labels[key]}</th><td>{summary.byServiceability[key]}</td></tr>)}</tbody></table></section>
      </div>
      <p className="report-note">Available Assets are serviceable and have no active Loan. Overdue Loans are included in Active Loans.</p>
    </>}
  </section>;
}
