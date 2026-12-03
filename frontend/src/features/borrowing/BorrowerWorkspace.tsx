import { useEffect, useRef, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import './borrowing.css';
import { LoanTiming } from '../loans/LoanTiming';
import { parseRoute, type Route } from '../../app/routes';
import { CompletedHistory } from '../loans/CompletedHistory';

export interface SelectedAsset { assetId: string; assetCode?: string; modelName?: string; category?: string; available?: boolean; serviceability?: string }
interface Asset { id: string; assetCode: string; modelName: string; category: string }
interface OwnRecord { id: string; asset: Asset; status?: 'PENDING' | 'FULFILLED' | 'CANCELLED'; createdAt?: string; checkedOutAt?: string; dueAt?: string; overdue?: boolean; cancelledAt?: string | null }
type View = { kind: 'home' | 'request' | 'requests' | 'loans' | 'history' | 'request-detail' | 'loan-detail'; id?: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// F-02 public navigation seam: display labels are untrusted text, never authority.
export function openBorrowRequest(asset: SelectedAsset) {
  const query = new URLSearchParams({ assetId: asset.assetId });
  for (const key of ['assetCode', 'modelName', 'category'] as const) if (asset[key]) query.set(key, asset[key]);
  window.location.hash = `request?${query}`;
}
function selection(): SelectedAsset | null {
  const route = parseRoute(window.location.hash);
  if (route.request && route.id) return { assetId: route.id };
  if (!window.location.hash.startsWith('#request?')) return null;
  const query = new URLSearchParams(window.location.hash.split('?')[1]);
  const assetId = query.get('assetId') ?? '';
  if (!uuid.test(assetId)) return null;
  return { assetId, assetCode: query.get('assetCode')?.slice(0,120), modelName: query.get('modelName')?.slice(0,120), category: query.get('category')?.slice(0,120) };
}
function viewForRoute(route: Route): View {
  if (route.request) return { kind: 'request' };
  if (route.task === 'history') return { kind: 'history' };
  if (route.task === 'my-requests' || route.task === 'my-loans') return {
    kind: route.id ? (route.task === 'my-requests' ? 'request-detail' : 'loan-detail') : route.task === 'my-requests' ? 'requests' : 'loans', id: route.id
  };
  return { kind: 'home' };
}
function initialView(): View { return viewForRoute(parseRoute(window.location.hash)); }
export function BorrowerWorkspace({ route, active = true }: { route?: Route; active?: boolean } = {}) {
  const { session, retry } = useAuth();
  const [legacyView, setView] = useState<View>(initialView);
  const view = route && active ? viewForRoute(route) : legacyView;
  const [selected, setSelected] = useState(selection);
  const [selectionReady, setSelectionReady] = useState(!route);
  const [selectionError, setSelectionError] = useState('');
  const [selectionAttempt, setSelectionAttempt] = useState(0);
  useEffect(() => {
    if (!route?.request || !active || !route.id) return;
    let current = true; setSelectionReady(false); setSelectionError('');
    request<Asset & { available: boolean; serviceability: string }>(`/assets/${route.id}`).then(asset => {
      if (!current) return;
      setSelected({ ...asset, assetId: asset.id }); setSelectionReady(true);
    }).catch(error => { if (current) { if (error instanceof ApiError && error.status === 401) retry(); setSelectionError(error instanceof Error ? error.message : 'Unable to check equipment.'); } });
    return () => { current = false; };
  }, [route?.path, active, selectionAttempt]);
  const [items, setItems] = useState<OwnRecord[]>([]);
  const [detail, setDetail] = useState<OwnRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcomes, setOutcomes] = useState<Record<string, { saved?: OwnRecord; uncertain?: boolean; error?: string }>>({});
  const outcome = outcomes[selected?.assetId ?? ''];
  const saved = outcome?.saved, uncertain = outcome?.uncertain;
  const [attempt, setAttempt] = useState(0);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelNotice, setCancelNotice] = useState('');
  const confirmationHeading = useRef<HTMLHeadingElement>(null);
  const cancellationStatus = useRef<HTMLParagraphElement>(null);
  const refreshRequests = useRef<HTMLButtonElement>(null);
  const recordsHeading = useRef<HTMLHeadingElement>(null);
  const cancelTriggers = useRef(new Map<string, HTMLButtonElement>());
  const focusRequest = useRef<'confirmation' | 'trigger' | 'status' | 'refresh' | 'records' | null>(null);
  const triggerId = useRef<string | null>(null);
  const successNavigation = useRef<string | null>(null);
  const cancelFlight = useRef(false);
  const visible = useRef(active); visible.current = active;
  // Resolve focus only after React has committed the replacement controls.
  useEffect(() => {
    const target = focusRequest.current;
    if (!target || !active || (target === 'records' && loading)) return;
    const element = target === 'confirmation' ? confirmationHeading.current
      : target === 'trigger' ? cancelTriggers.current.get(triggerId.current ?? '')
      : target === 'status' ? cancellationStatus.current
      : target === 'refresh' ? refreshRequests.current : route && list ? document.querySelector<HTMLElement>('main h1') : recordsHeading.current;
    if (element?.isConnected && !(element instanceof HTMLButtonElement && element.disabled)) {
      element.focus();
      focusRequest.current = null;
    }
  });
  const inFlight = useRef(false);
  const submissionVersion = useRef(0);
  useEffect(() => {
    const change = () => {
      if (route && !active) return;
      setView(initialView());
      if (parseRoute(window.location.hash).request) setSelected(selection());
      setConfirmId(null);
      if (!cancelFlight.current) setCancelError('');
      if (successNavigation.current !== window.location.hash) { setCancelNotice(''); focusRequest.current = null; }
      else focusRequest.current = 'status';
      successNavigation.current = null;
    };
    if (route) { change(); return; }
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, [route?.path, active]);
  useEffect(() => () => { submissionVersion.current++; }, []);
  const denied = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) retry();
    return e instanceof Error ? e.message : 'Unable to load your records.';
  };
  useEffect(() => {
    if (!active || !['requests','loans','request-detail','loan-detail'].includes(view.kind)) return;
    let current = true; setLoading(true); setError(''); setDetail(null); setItems([]);
    const type = view.kind.startsWith('request') ? 'borrow-requests' : 'loans';
    const path = `/me/${type}${view.id ? `/${encodeURIComponent(view.id)}` : ''}`;
    request<{items:OwnRecord[]} | OwnRecord>(path).then(data => {
      if (!current) return;
      if ('items' in data) setItems(data.items); else setDetail(data);
    }).catch(e => { if (current) setError(denied(e)); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [view.kind, view.id, attempt, active]);
  function navigate(kind: 'requests' | 'loans' | 'history', id?: string) {
    const target = route ? (kind === 'requests' ? '/my-requests' : kind === 'loans' ? '/my-loans' : '/history') : kind;
    const hash = `${target}${id ? `/${id}` : ''}`;
    if (window.location.hash === `#${hash}`) setAttempt(n => n + 1); else window.location.hash = hash;
  }
  async function submit() {
    if (inFlight.current || !selected || uncertain || saved || !selectionReady || (route && selected.assetId !== route.id) || selected.available === false) return;
    const assetId = selected.assetId;
    const update = (value: { saved?: OwnRecord; uncertain?: boolean; error?: string }) => setOutcomes(current => ({ ...current, [assetId]: value }));
    inFlight.current = true; setBusy(true); update({});
    const version = submissionVersion.current;
    try {
      const value = await request<OwnRecord>('/borrow-requests', { body: { assetId }, csrf: session?.csrfToken });
      if (submissionVersion.current === version) { update({ saved: value }); setAttempt(value => value + 1); }
    } catch (e) {
      if (submissionVersion.current !== version) return;
      const unknown = !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || (e.status >= 200 && e.status < 300);
      update({ uncertain: unknown, error: `${denied(e)}${unknown ? ' Check My Requests before submitting again; the outcome could not be confirmed.' : ''}` });
    } finally { inFlight.current = false; setBusy(false); }
  }
  async function cancelRequest(row: OwnRecord) {
    if (cancelFlight.current) return;
    cancelFlight.current = true; setCancelBusy(true); setCancelError('');
    setCancelNotice(`Cancelling request for ${row.asset.assetCode}…`);
    focusRequest.current = 'status';
    const version = submissionVersion.current;
    const startedAt = window.location.hash;
    try {
      const cancelled = await request<OwnRecord>(`/me/borrow-requests/${encodeURIComponent(row.id)}/cancel`, { body: {}, csrf: session?.csrfToken });
      if (version === submissionVersion.current) {
        // Remove stale pending actions immediately, even while history reloads.
        setItems(current => current.map(item => item.id === row.id ? cancelled : item));
        setDetail(current => current?.id === row.id ? cancelled : current);
        setConfirmId(null);
        if (window.location.hash !== startedAt || !visible.current) return;
        setCancelNotice(`Request for ${row.asset.assetCode} has been cancelled. Its history has been kept.`);
        focusRequest.current = 'status';
        successNavigation.current = route ? '#/my-requests' : '#requests';
        if (!route || visible.current) navigate('requests');
      }
    } catch (e) {
      if (version === submissionVersion.current) {
        const unknown = !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || (e.status >= 200 && e.status < 300);
        setCancelError(`${denied(e)}${unknown ? ' The outcome could not be confirmed; refresh your requests before trying again.' : ''}`);
        setCancelNotice('');
        setConfirmId(null);
        focusRequest.current = 'refresh';
      }
    } finally { cancelFlight.current = false; setCancelBusy(false); }
  }
  function cancelControls(row: OwnRecord) {
    if (row.status !== 'PENDING') return null;
    return confirmId === row.id ? <section className="cancellation-confirmation" role="group"
      aria-labelledby={`cancel-title-${row.id}`} aria-describedby={`cancel-description-${row.id}`} aria-busy={cancelBusy}>
      <h3 id={`cancel-title-${row.id}`} ref={confirmationHeading} tabIndex={-1}>Cancel request for {row.asset.assetCode}?</h3>
      <p id={`cancel-description-${row.id}`}>This ends your pending request. The request and its history will be kept.</p>
      <div className="cancellation-actions">
        <button type="button" className="cancellation-keep" disabled={cancelBusy} onClick={() => {
          triggerId.current = row.id; focusRequest.current = 'trigger'; setConfirmId(null);
        }}>Keep request</button>
        <button type="button" className="cancellation-destructive" disabled={cancelBusy} onClick={() => void cancelRequest(row)}>
          {cancelBusy ? 'Cancelling…' : 'Confirm cancellation'}
        </button>
      </div>
    </section> : <button type="button" className="cancellation-trigger" disabled={cancelBusy || !!cancelError}
      ref={element => { if (element) cancelTriggers.current.set(row.id, element); else cancelTriggers.current.delete(row.id); }}
      onClick={() => {
        setCancelError(''); setCancelNotice(''); focusRequest.current = 'confirmation'; setConfirmId(row.id);
      }}>Cancel request</button>;
  }
  const list = view.kind === 'requests' || view.kind === 'loans';
  const isRequest = view.kind.startsWith('request');
  return <section className="borrowing" aria-label="Your borrowing records">
    {!route && <nav className="borrowing-nav" aria-label="Borrower records">
      <button onClick={() => navigate('requests')}>My Requests</button>
      <button onClick={() => navigate('loans')}>My Active Loans</button>
      <button onClick={() => navigate('history')}>Completed History</button>
    </nav>}
    {view.kind === 'history' && <CompletedHistory role="BORROWER" active={active} />}
    {view.kind === 'home' && <p>Select equipment from the catalog when available, or open your own records above.</p>}
    {view.kind === 'request' && <section aria-labelledby="request-title">
      <h2 id="request-title">Request selected Asset</h2>
      {!selected ? <p role="alert">Select a valid Asset from the equipment catalog.</p> : <>
        <p>{selected.assetCode ?? selected.assetId}{selected.modelName ? ` — ${selected.modelName}` : ''}</p>
        <p>A PENDING request does not reserve equipment or guarantee checkout.</p>
        {!selectionReady && !selectionError && <p role="status">Checking current equipment availability…</p>}
        {selectionError && <div><p role="alert">{selectionError}</p><button type="button" onClick={() => setSelectionAttempt(value => value + 1)}>Retry equipment check</button></div>}
        {selectionReady && selected.available === false && <p role="alert">This equipment is currently unavailable. Review your requests or return to Equipment.</p>}
        {saved ? <div role="status"><p>Request saved — {saved.status}</p><button onClick={() => navigate('requests', saved.id)}>View saved request</button></div> :
          <form onSubmit={e => { e.preventDefault(); void submit(); }} aria-busy={busy}>
            <button className="primary-button" disabled={busy || uncertain || !selectionReady || (!!route && selected?.assetId !== route.id) || selected.available === false} type="submit">{busy ? 'Submitting…' : 'Submit request'}</button>
          </form>}
      </>}
    </section>}
    {list && !route && <h2 ref={recordsHeading} tabIndex={-1}>{isRequest ? 'My Requests' : 'My Active Loans'}</h2>}
    {!list && view.kind.endsWith('-detail') && <h2 ref={recordsHeading} tabIndex={-1}>{isRequest ? 'Request detail' : 'Active Loan detail'}</h2>}
    <p role="status" aria-label="Cancellation update" aria-atomic="true" ref={cancellationStatus} data-operation-focus={cancelNotice ? 'true' : undefined} tabIndex={-1}
      className="cancellation-feedback">{cancelNotice}</p>
    {loading && <p role="status">Loading your records…</p>}
    {view.kind === 'request' && outcome?.error && <p role="alert" className="error">{outcome.error}</p>}
    {error && view.kind !== 'request' && <div><p role="alert" className="error">{error}</p><button onClick={() => setAttempt(n => n + 1)}>Try again</button></div>}
    {cancelError && <div><p role="alert" className="error">{cancelError}</p><button type="button" ref={refreshRequests} onClick={() => {
      setCancelError(''); setConfirmId(null); focusRequest.current = 'records'; setAttempt(n => n + 1);
    }}>Refresh requests</button></div>}
    {!loading && !error && list && (items.length ? <ul className="record-list">{items.map(row => <li key={row.id}>
      <button onClick={() => navigate(isRequest ? 'requests' : 'loans', row.id)}>{row.asset.assetCode} — {row.asset.modelName}</button>
      {isRequest ? <span className={row.status ? `request-status ${row.status.toLowerCase()}` : undefined}>{row.status}</span>
        : <LoanTiming checkedOutAt={row.checkedOutAt} dueAt={row.dueAt} overdue={row.overdue} />}
      {row.cancelledAt && <span>Cancelled: <time dateTime={row.cancelledAt}>{new Date(row.cancelledAt).toLocaleString()}</time></span>}
      {isRequest && cancelControls(row)}
    </li>)}</ul> : <p>{isRequest ? 'No requests yet.' : 'No active Loans.'}</p>)}
    {!loading && !error && detail && <div className="record-detail">
      <p>{detail.asset.assetCode} — {detail.asset.modelName}</p><p>{detail.asset.category}</p>
      {detail.status && <p className={`request-status ${detail.status.toLowerCase()}`}>{detail.status}</p>}
      {detail.cancelledAt && <p>Cancelled: <time dateTime={detail.cancelledAt}>{new Date(detail.cancelledAt).toLocaleString()}</time></p>}
      {isRequest ? <p>Requested: <time dateTime={detail.createdAt}>{new Date(detail.createdAt ?? '').toLocaleString()}</time></p>
        : <LoanTiming checkedOutAt={detail.checkedOutAt} dueAt={detail.dueAt} overdue={detail.overdue} />}
      <p className="record-id">Record: {detail.id}</p>
      {isRequest && cancelControls(detail)}
      <button onClick={() => navigate(isRequest ? 'requests' : 'loans')}>Back to list</button>
    </div>}
  </section>;
}
