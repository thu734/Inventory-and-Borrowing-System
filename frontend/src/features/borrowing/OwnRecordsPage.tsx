import type { ReactNode } from 'react';
import { LoanTiming, formatBangkok } from '../loans/LoanTiming';

export interface OwnRecord { id: string; borrowRequestId?: string; asset: { id: string; assetCode: string; modelName: string; category: string }; status?: 'PENDING' | 'FULFILLED' | 'CANCELLED'; createdAt?: string; checkedOutAt?: string; dueAt?: string; overdue?: boolean; cancelledAt?: string | null }
export function OwnRecordsPage({ items, detail, isRequest, navigate, cancelControls }: {
  items?: OwnRecord[]; detail?: OwnRecord | null; isRequest: boolean;
  navigate: (id?: string) => void; cancelControls: (row: OwnRecord) => ReactNode;
}) {
  if (items) return items.length ? <ul className="record-list">{items.map(row => <li key={row.id}>
    <button onClick={() => navigate(row.id)}>{row.asset.assetCode} — {row.asset.modelName}</button>
    {isRequest ? <><span className={row.status ? `request-status ${row.status.toLowerCase()}` : undefined}>{row.status}</span>{row.createdAt && <span>Requested: <time dateTime={row.createdAt}>{formatBangkok(row.createdAt)}</time></span>}</>
      : <LoanTiming checkedOutAt={row.checkedOutAt} dueAt={row.dueAt} overdue={row.overdue} />}
    {row.cancelledAt && <span>Cancelled: <time dateTime={row.cancelledAt}>{formatBangkok(row.cancelledAt)}</time></span>}
    {isRequest && cancelControls(row)}
  </li>)}</ul> : <p>{isRequest ? 'No requests yet.' : 'No active Loans.'}</p>;
  if (!detail) return null;
  return <div className="record-detail">
    <p>{detail.asset.assetCode} — {detail.asset.modelName}</p><p>{detail.asset.category}</p>
    {detail.status && <p className={`request-status ${detail.status.toLowerCase()}`}>{detail.status}</p>}
    {detail.cancelledAt && <p>Cancelled: <time dateTime={detail.cancelledAt}>{formatBangkok(detail.cancelledAt)}</time></p>}
    {isRequest ? <p>Requested: <time dateTime={detail.createdAt}>{detail.createdAt ? formatBangkok(detail.createdAt) : 'Unavailable'}</time></p>
      : <LoanTiming checkedOutAt={detail.checkedOutAt} dueAt={detail.dueAt} overdue={detail.overdue} />}
    <p className="record-id">Record: {detail.id}</p>
    {!isRequest && <details><summary>Record identifiers</summary><p>Asset ID: {detail.asset.id}</p><p>Request ID: {detail.borrowRequestId}</p></details>}
    {isRequest && cancelControls(detail)}
    <button onClick={() => navigate()}>Back to list</button>
  </div>;
}
