import type { ReactNode } from 'react';
import { LoanTiming, formatBangkok } from '../loans/LoanTiming';
import './records.css';
export interface OwnRecord { id: string; borrowRequestId?: string; asset: { id: string; assetCode: string; modelName: string; category: string }; status?: 'PENDING' | 'FULFILLED' | 'CANCELLED'; createdAt?: string; checkedOutAt?: string; dueAt?: string; overdue?: boolean; cancelledAt?: string | null }
export function MyRequestsPage({ items, open, controls }: { items: OwnRecord[]; open: (id: string) => void; controls: (row: OwnRecord) => ReactNode }) {
  return <div className="bb-records"><p className="catalog-notice"><strong>Pending is not a reservation.</strong> A Custodian must complete checkout before a Loan is created.</p>
    {!items.length ? <p>No requests yet.</p> : <><table aria-label="My Requests"><thead><tr><th scope="col">Equipment</th><th scope="col">Requested (Bangkok time)</th><th scope="col">Request status</th><th scope="col">Action</th></tr></thead><tbody>
      {items.map(row => <tr key={row.id}><td><span className="bb-cell-label" aria-hidden="true">Equipment</span><button className="bb-record-link" onClick={() => open(row.id)}><strong>{row.asset.modelName}</strong><span className="bb-record-code">{row.asset.assetCode}</span><span className="bb-record-destination">View details <span aria-hidden="true">→</span></span></button><small>{row.asset.category}</small></td>
        <td><span className="bb-cell-label" aria-hidden="true">Requested (Bangkok time)</span>{row.createdAt ? <time dateTime={row.createdAt}>{formatBangkok(row.createdAt)}</time> : 'Unavailable'}</td>
        <td><span className="bb-cell-label" aria-hidden="true">Request status</span><span className={`request-status ${row.status?.toLowerCase()}`}>{row.status}</span>{row.cancelledAt && <small>Cancelled: <time dateTime={row.cancelledAt}>{formatBangkok(row.cancelledAt)}</time></small>}</td>
        <td><span className="bb-cell-label" aria-hidden="true">Action</span>{row.status === 'PENDING' ? controls(row) : <span>No action</span>}</td></tr>)}
    </tbody></table><p className="bb-record-count">{items.length} records · Requests are not reservations</p></>}
  </div>;
}
export function MyLoansPage({ items, open }: { items: OwnRecord[]; open: (id: string) => void }) {
  return <div className="bb-records"><p className="catalog-notice">Loans are due 7 days (168 hours) after checkout. Dates are shown in Bangkok time.</p>
    {!items.length ? <p>No active Loans.</p> : <><table aria-label="My Loans"><thead><tr><th scope="col">Equipment</th><th scope="col">Checked out (Bangkok time)</th><th scope="col">Due (Bangkok time)</th><th scope="col">Status</th></tr></thead><tbody>
      {items.map(row => <tr key={row.id}><td><span className="bb-cell-label" aria-hidden="true">Equipment</span><button className="bb-record-link" onClick={() => open(row.id)}><strong>{row.asset.modelName}</strong><span className="bb-record-code">{row.asset.assetCode}</span><span className="bb-record-destination">View details <span aria-hidden="true">→</span></span></button><small>{row.asset.category}</small></td>
        <td><span className="bb-cell-label" aria-hidden="true">Checked out (Bangkok time)</span>{row.checkedOutAt ? <time dateTime={row.checkedOutAt}>{formatBangkok(row.checkedOutAt)}</time> : 'Unavailable'}</td>
        <td><span className="bb-cell-label" aria-hidden="true">Due (Bangkok time)</span>{row.dueAt ? <time dateTime={row.dueAt}>{formatBangkok(row.dueAt)}</time> : 'Unavailable'}</td>
        <td><span className="bb-cell-label" aria-hidden="true">Status</span><span className={`wp05-badge ${row.overdue ? 'overdue' : 'active'}`}>{typeof row.overdue === 'boolean' ? row.overdue ? 'OVERDUE' : 'ACTIVE' : 'Unavailable'}</span></td></tr>)}
    </tbody></table><p className="bb-record-count">{items.length} records · Active Loans only</p></>}
  </div>;
}
export function OwnRecordDetail({ row, isRequest, controls, back }: { row: OwnRecord; isRequest: boolean; controls: (row: OwnRecord) => ReactNode; back: () => void }) {
  return <div className="record-detail bb-records"><nav className="wp05-breadcrumb" aria-label="Record breadcrumb"><button className="secondary-button" onClick={back}>Back to {isRequest ? 'My Requests' : 'My Loans'}</button></nav><h3>{row.asset.modelName}</h3><p className="wp05-code">{row.asset.assetCode}</p><p>{row.asset.category}</p>
    {row.status && <p className={`request-status ${row.status.toLowerCase()}`}>{row.status}</p>}
    {isRequest ? <p>Requested (Bangkok time): {row.createdAt ? <time dateTime={row.createdAt}>{formatBangkok(row.createdAt)}</time> : 'Unavailable'}</p> : <LoanTiming checkedOutAt={row.checkedOutAt} dueAt={row.dueAt} overdue={row.overdue} />}
    {row.cancelledAt && <p>Cancelled: <time dateTime={row.cancelledAt}>{formatBangkok(row.cancelledAt)}</time></p>}
    <details className="record-identifiers"><summary>Record identifiers</summary><dl><div><dt>Record ID</dt><dd>{row.id}</dd></div><div><dt>Asset ID</dt><dd>{row.asset.id}</dd></div>{row.borrowRequestId && <div><dt>Request ID</dt><dd>{row.borrowRequestId}</dd></div>}</dl></details>
    {isRequest && controls(row)}
  </div>;
}
