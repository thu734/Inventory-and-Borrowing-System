import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import './borrowing.css';
import { RequestReviewPage } from './RequestReviewPage';
import { MyRequestsPage, MyLoansPage, OwnRecordDetail, type OwnRecord } from './BorrowerPages';
import { parseRoute, type Route } from '../../app/routes';
import { CompletedHistory } from '../loans/CompletedHistory';

export interface SelectedAsset { assetId: string; assetCode?: string; modelName?: string; category?: string; available?: boolean; serviceability?: string }
interface Asset { id: string; assetCode: string; modelName: string; category: string }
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
export function BorrowerWorkspace({ route, active = true, reconciledRequest }: { route?: Route; active?: boolean; reconciledRequest?: { id: string; asset?: { id: string }; status?: string } | null } = {}) {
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
  const outcomesRef = useRef(outcomes); outcomesRef.current = outcomes;
  useEffect(() => {
    if (reconciledRequest?.status === 'CANCELLED') {
      setCancelError('');
      setItems(current => current.map(row => row.id === reconciledRequest.id ? { ...row, status: 'CANCELLED' } : row));
      setDetail(current => current?.id === reconciledRequest.id ? { ...current, status: 'CANCELLED' } : current);
      setAttempt(value => value + 1);
      return;
    }
    if (!reconciledRequest?.asset?.id || reconciledRequest.status !== 'PENDING') return;
    const assetId = reconciledRequest.asset.id;
    setOutcomes(current => ({ ...current, [assetId]: { saved: reconciledRequest as OwnRecord } }));
    setAttempt(value => value + 1);
  }, [reconciledRequest]);
  useEffect(() => {
    if (!active || !route?.request || !route.id) return;
    const prior = outcomesRef.current[route.id]?.saved;
    if (!prior) return;
    let current = true;
    request<OwnRecord>(`/me/borrow-requests/${encodeURIComponent(prior.id)}`).then(row => {
      if (!current || row.status === 'PENDING') return;
      setOutcomes(previous => previous[route.id!]?.saved?.id === prior.id ? { ...previous, [route.id!]: {} } : previous);
    }).catch(() => { /* Preserve the confirmed outcome until its status can be read. */ });
    return () => { current = false; };
  }, [route?.path, active]);
  const outcome = outcomes[selected?.assetId ?? ''];
  const saved = outcome?.saved, uncertain = outcome?.uncertain;
  const [attempt, setAttempt] = useState(0);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelNotice, setCancelNotice] = useState('');
  const confirmationKeep = useRef<HTMLButtonElement>(null);
  const confirmationConfirm = useRef<HTMLButtonElement>(null);
  const confirmationProgress = useRef<HTMLParagraphElement>(null);
  const confirmationDialog = useRef<HTMLElement>(null);
  const cancellationStatus = useRef<HTMLParagraphElement>(null);
  const refreshRequests = useRef<HTMLButtonElement>(null);
  const recordsHeading = useRef<HTMLHeadingElement>(null);
  const cancelTriggers = useRef(new Map<string, HTMLButtonElement>());
  const focusRequest = useRef<'confirmation' | 'trigger' | 'status' | 'refresh' | 'records' | null>(null);
  const triggerId = useRef<string | null>(null);
  const successNavigation = useRef<string | null>(null);
  const cancelFlight = useRef(false);
  const visible = useRef(active); visible.current = active;
  useLayoutEffect(() => {
    const dialog = confirmationDialog.current;
    if (!confirmId || !active || !dialog) return;
    const changed: Element[] = [];
    let child: Element = dialog;
    while (child.parentElement && child.parentElement !== document.body) {
      for (const sibling of Array.from(child.parentElement.children)) {
        if (sibling !== child && !sibling.hasAttribute('inert')) { sibling.setAttribute('inert', ''); changed.push(sibling); }
      }
      child = child.parentElement;
    }
    const keepFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog.contains(event.target)) {
        (cancelFlight.current ? confirmationProgress.current : confirmationKeep.current)?.focus();
      }
    };
    document.addEventListener('focusin', keepFocus);
    return () => { document.removeEventListener('focusin', keepFocus); changed.forEach(element => element.removeAttribute('inert')); };
  }, [confirmId, active]);
  // Resolve focus only after React has committed the replacement controls.
  useEffect(() => {
    const target = focusRequest.current;
    if (!target || !active || (target === 'records' && loading)) return;
    const element = target === 'confirmation' ? confirmationKeep.current
      : target === 'trigger' ? cancelTriggers.current.get(triggerId.current ?? '')
      : target === 'status' ? (cancelBusy && confirmId ? confirmationProgress.current : cancellationStatus.current)
      : target === 'refresh' ? refreshRequests.current : route ? document.querySelector<HTMLElement>('main h1') : recordsHeading.current;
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
        // Invalidate reads that may have begun before the confirmed write.
        setAttempt(value => value + 1);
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
    return confirmId === row.id ? <section ref={confirmationDialog} className="cancellation-confirmation" role="dialog" aria-modal="true"
      aria-labelledby={`cancel-title-${row.id}`} aria-describedby={`cancel-description-${row.id}`} aria-busy={cancelBusy} onKeyDown={event => {
        if (event.key === 'Escape' && !cancelFlight.current) { event.preventDefault(); triggerId.current = row.id; focusRequest.current = 'trigger'; setConfirmId(null); }
        if (event.key === 'Tab' && cancelFlight.current) { event.preventDefault(); confirmationProgress.current?.focus(); }
        else if (event.key === 'Tab') {
          if (event.shiftKey && document.activeElement === confirmationKeep.current) { event.preventDefault(); confirmationConfirm.current?.focus(); }
          else if (!event.shiftKey && document.activeElement === confirmationConfirm.current) { event.preventDefault(); confirmationKeep.current?.focus(); }
        }
      }}>
      <div role="group" aria-labelledby={`cancel-title-${row.id}`} aria-describedby={`cancel-description-${row.id}`}>
      <h3 id={`cancel-title-${row.id}`}>Cancel request for {row.asset.assetCode}?</h3>
      <p id={`cancel-description-${row.id}`}>This ends your pending request. The request and its history will be kept.</p>
      {cancelBusy && <p role="status" aria-label="Cancellation progress" tabIndex={-1} ref={confirmationProgress}>Cancelling request for {row.asset.assetCode}…</p>}
      <div className="cancellation-actions">
        <button type="button" ref={confirmationKeep} className="cancellation-keep" disabled={cancelBusy} onClick={() => {
          triggerId.current = row.id; focusRequest.current = 'trigger'; setConfirmId(null);
        }}>Keep request</button>
        <button type="button" ref={confirmationConfirm} className="cancellation-destructive" disabled={cancelBusy} onClick={() => void cancelRequest(row)}>
          {cancelBusy ? 'Cancelling…' : 'Confirm cancellation'}
        </button>
      </div>
      </div></section> : <button type="button" className="cancellation-trigger" disabled={cancelBusy || !!cancelError}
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
    {view.kind === 'request' && <RequestReviewPage asset={selected} ready={selectionReady && (!route || selected?.assetId === route.id)} busy={busy} uncertain={uncertain} saved={!route || selected?.assetId === route.id ? saved : undefined} loadError={selectionError} error={!route || selected?.assetId === route.id ? outcome?.error : undefined} submit={() => void submit()} retry={() => setSelectionAttempt(value => value + 1)} viewSaved={id => navigate('requests', id)} />}
    {list && !route && <h2 ref={recordsHeading} tabIndex={-1}>{isRequest ? 'My Requests' : 'My Active Loans'}</h2>}
    {!route && !list && view.kind.endsWith('-detail') && <h2 ref={recordsHeading} tabIndex={-1}>{isRequest ? 'Request detail' : 'Active Loan detail'}</h2>}
    <p role="status" aria-label="Cancellation update" aria-atomic="true" ref={cancellationStatus} data-operation-focus={cancelNotice ? 'true' : undefined} tabIndex={-1}
      className="cancellation-feedback">{cancelNotice}</p>
    {loading && <p role="status">Loading your records…</p>}
    {error && view.kind !== 'request' && <div><p role="alert" className="error">{error}</p><button onClick={() => setAttempt(n => n + 1)}>Try again</button><div className="wp05-recovery-links"><a href={isRequest ? '#/my-requests' : '#/my-loans'}>Back to {isRequest ? 'My Requests' : 'My Loans'}</a><a href="#/history">History</a></div></div>}
    {cancelError && <div><p role="alert" className="error">{cancelError}</p><button type="button" ref={refreshRequests} onClick={() => {
      setCancelError(''); setConfirmId(null); focusRequest.current = 'records'; setAttempt(n => n + 1);
    }}>Refresh requests</button></div>}
    {!loading && !error && list && (isRequest ? <MyRequestsPage items={items} open={id => navigate('requests', id)} controls={cancelControls} /> : <MyLoansPage items={items} open={id => navigate('loans', id)} />)}
    {!loading && !error && view.kind.endsWith('-detail') && detail && detail.id === view.id && <OwnRecordDetail row={detail} isRequest={isRequest} controls={cancelControls} back={() => navigate(isRequest ? 'requests' : 'loans')} />}
  </section>;
}
