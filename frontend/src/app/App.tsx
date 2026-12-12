import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useAuth } from '../features/auth/AuthProvider';
import { LoginPage } from '../features/auth/LoginPage';
import { BorrowerWorkspace } from '../features/borrowing/BorrowerWorkspace';
import { EquipmentCatalog } from '../features/catalog/EquipmentCatalog';
import { EquipmentDetailPage } from '../features/catalog/EquipmentDetailPage';
import { CustodianWorkspace } from '../features/custodian/CustodianWorkspace';
import { AppHeader } from '../components/AppHeader';
import { PageHeader } from '../components/PageHeader';
import { InventoryReport } from '../features/reports/InventoryReport';
import { Feedback } from '../components/Feedback';
import { parseRoute, taskNames, type Route } from './routes';
import { getOperations, setOperationScope, subscribeOperations } from './operations';
import { OperationNotice } from './OperationNotice';
import './shell.css';

function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const update = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', update); window.addEventListener('popstate', update);
    return () => { window.removeEventListener('hashchange', update); window.removeEventListener('popstate', update); };
  }, []);
  return route;
}
export function App() {
  const { session, loading, error, retry, logout } = useAuth();
  const route = useRoute();
  const [busy, setBusy] = useState(false), [logoutError, setLogoutError] = useState('');
  const [reconciledRequest, setReconciledRequest] = useState<{ scope: string; row: { id: string; asset?: { id: string }; status?: string } } | null>(null);
  const main = useRef<HTMLElement>(null);
  const wasAnonymous = useRef(false);
  useEffect(() => {
    if (loading || error) return;
    if (!session) { wasAnonymous.current = true; document.title = 'Sign in · BorrowBase'; }
    else if (wasAnonymous.current) {
      wasAnonymous.current = false;
      if (route.state !== 'page' || (route.role && route.role !== session.user.role)) window.location.hash = '/equipment';
    }
  }, [loading, error, session, route.path]);
  const operations = useSyncExternalStore(subscribeOperations, getOperations);
  useLayoutEffect(() => { setReconciledRequest(null); setOperationScope(session ? `${session.user.id}:${session.csrfToken}` : ''); return () => setOperationScope(''); }, [session?.user.id, session?.csrfToken]);
  async function signOut() {
    if (busy || operations.some(row => row.state === 'pending')) return;
    setBusy(true); setLogoutError('');
    try { await logout(); } catch { setLogoutError('Logout was not confirmed. Check your connection and try again.'); }
    finally { setBusy(false); }
  }
  return <div className="bb-app"><a className="skip" href="#main" onClick={event => { event.preventDefault(); main.current?.focus(); }}>Skip to content</a>
    <AppHeader user={loading || error ? undefined : session?.user} active={route.task} path={route.path} busy={busy} pending={operations.some(row => row.state === 'pending')} logout={() => void signOut()} />
    <main ref={main} tabIndex={-1} className="bb-main" id="main">
      {loading ? <p role="status">Checking your session…</p> : error ? <section className="card status-card"><h1>Service unavailable</h1><p role="alert">{error}</p><button onClick={retry}>Try again</button></section>
        : !session ? <LoginPage /> : <>
          {logoutError && <Feedback title="Sign out needs attention" error><p>{logoutError}</p></Feedback>}
          <OperationNotice operations={operations} onRequestConfirmed={row => setReconciledRequest({ scope: `${session.user.id}:${session.csrfToken}`, row })} />
          <TaskShell key={`${session.user.id}:${session.csrfToken}`} route={route} role={session.user.role} reconciledRequest={reconciledRequest?.scope === `${session.user.id}:${session.csrfToken}` ? reconciledRequest.row : null} />
        </>}
    </main>
  </div>;
}
function TaskShell({ route, role, reconciledRequest }: { route: Route; role: 'BORROWER' | 'CUSTODIAN'; reconciledRequest: { id: string; asset?: { id: string }; status?: string } | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [visited, setVisited] = useState({ equipment: false, borrower: false, custodian: false, reports: false });
  const forbidden = route.state === 'page' && route.role && route.role !== role;
  const valid = route.state === 'page' && !forbidden;
  const equipment = valid && route.task === 'equipment' && !route.request && !route.id;
  const equipmentDetail = valid && route.task === 'equipment' && !route.request && !!route.id;
  const reports = valid && role === 'CUSTODIAN' && route.task === 'reports';
  const borrower = valid && role === 'BORROWER' && (!!route.request || ['my-requests', 'my-loans', 'history'].includes(route.task ?? ''));
  const custodian = valid && role === 'CUSTODIAN' && ['requests', 'loans', 'inventory', 'history'].includes(route.task ?? '');
  const title = forbidden ? 'Forbidden' : route.state === 'not-found' ? 'Not found' : route.task === 'reports' ? 'Reports' : route.request ? 'Request selected Asset' : route.task === 'equipment' ? (route.id ? 'Equipment details' : 'Equipment') : route.id && route.task === 'my-requests' ? 'Request detail' : route.id && route.task === 'my-loans' ? 'Active Loan detail' : taskNames[route.task ?? 'equipment'];
  useLayoutEffect(() => {
    const path = route.state === 'login' ? '/equipment' : route.path;
    if (window.location.hash !== `#${path}`) window.history.replaceState(null, '', `#${path}`);
    if (route.state === 'login') window.dispatchEvent(new HashChangeEvent('hashchange'));
    document.title = `${title} · BorrowBase`;
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement && focused.dataset.operationFocus === 'true')) heading.current?.focus();
  }, [route.path, route.state, title]);
  useEffect(() => { setVisited(previous => ({ equipment: previous.equipment || equipment, borrower: previous.borrower || borrower, custodian: previous.custodian || custodian, reports: previous.reports || reports })); }, [equipment, borrower, custodian, reports]);
  const changed = () => setCatalogVersion(version => version + 1);
  return <><PageHeader title={title} ref={heading} />
    {forbidden ? <Feedback title="Access restricted" error><p>This task is not available for your role.</p><a href="#/equipment">Back to Equipment</a></Feedback>
      : route.state === 'not-found' ? <Feedback title="Invalid link" error><p>This page does not exist. Check the link or return to Equipment.</p><a href="#/equipment">Back to Equipment</a></Feedback> : null}
    {(reports || visited.reports) && <div hidden={!reports} className="bb-task-panel"><InventoryReport active={reports} refreshVersion={catalogVersion} /></div>}
    {(equipment || visited.equipment) && <div hidden={!equipment} className="bb-task-panel wp05-page-surface"><EquipmentCatalog canBorrow={role === 'BORROWER'} refreshVersion={catalogVersion} active={equipment} routed /></div>}
    {equipmentDetail && route.id && <div className="wp05-page-surface"><EquipmentDetailPage id={route.id} canBorrow={role === 'BORROWER'} refreshVersion={catalogVersion} /></div>}
    {(borrower || visited.borrower) && <div hidden={!borrower} className="bb-task-panel wp05-page-surface"><BorrowerWorkspace route={route} active={borrower} reconciledRequest={reconciledRequest} /></div>}
    {(custodian || visited.custodian) && <div hidden={!custodian} className="bb-task-panel"><CustodianWorkspace task={custodian ? route.task : undefined} active={custodian} detailId={custodian ? route.id : undefined} inventoryPage={custodian ? route.inventoryPage : undefined} onNavigate={page => { window.location.hash = `/${page.task}${page.id ? `/${page.id}` : ''}`; }} onInventoryNavigate={page => { const [group, action] = page.kind.split('-'); const base = group === 'asset' || group === 'assets' ? 'assets' : 'models'; window.location.hash = `/inventory/${base}${action === 'new' ? '/new' : action === 'edit' && 'id' in page ? `/${page.id}/edit` : ''}`; }} onCheckout={changed} onReturned={changed} onInventoryChanged={changed} /></div>}
  </>;
}
