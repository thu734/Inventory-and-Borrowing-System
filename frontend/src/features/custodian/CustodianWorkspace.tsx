import { InventoryAdministration, type InventoryPage } from '../inventory/InventoryAdministration';

import { useEffect, useRef, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import './custodian.css';
import { RequestsPage, LoansPage, type CustodianPage } from './CustodianPages';
import type { Task } from '../../app/routes';
import { CompletedHistory } from '../loans/CompletedHistory';

type RequestStatus = 'PENDING' | 'FULFILLED' | 'CANCELLED';

interface CustodianAsset {
  id: string;
  assetCode: string;
  modelName: string;
  category: string;
  serviceability: 'SERVICEABLE' | 'MAINTENANCE' | 'RETIRED';
  available: boolean;
}

export interface CustodianRequest {
  id: string;
  borrower: {
    id: string;
    displayName: string;
  };
  status: RequestStatus;
  createdAt: string;
  fulfilledAt: string | null;
  cancelledAt?: string | null;
  asset: CustodianAsset;
}

export interface CustodianLoan {
  id: string;
  borrowRequestId: string;
  borrower: {
    id: string;
    displayName: string;
  };
  asset: CustodianAsset;
  checkedOutAt: string;
  dueAt: string;
  overdue: boolean;
}

type ReturnedLoan = Omit<CustodianLoan, 'dueAt' | 'overdue'>;

interface CheckoutResult {
  request: CustodianRequest;
  loan: CustodianLoan;
}

export type Filter = 'PENDING' | 'ALL';

function messageFromError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.';
}

export function CustodianWorkspace({ onCheckout, onReturned, onInventoryChanged, task, active = true, detailId, onNavigate, inventoryPage, onInventoryNavigate }: { inventoryPage?: InventoryPage; onInventoryNavigate?: (page: InventoryPage) => void; onNavigate?: (page: CustodianPage) => void; task?: Task; active?: boolean; detailId?: string; onCheckout?: () => void; onReturned?: () => void; onInventoryChanged?: () => void } = {}) {
  const { session, retry } = useAuth();

  const [inventoryActive, setInventoryActive] = useState(false);
  const [inventoryVisited, setInventoryVisited] = useState(false);
  const [historyVisited, setHistoryVisited] = useState(false);
  const integrated = task !== undefined || !active;
  useEffect(() => { if (task === 'inventory') setInventoryVisited(true); if (task === 'history') setHistoryVisited(true); }, [task]);
  const [historyActive, setHistoryActive] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [requests, setRequests] = useState<CustodianRequest[]>([]);
  const [loans, setLoans] = useState<CustodianLoan[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [uncertainId, setUncertainId] = useState<string | null>(null);

  const [success, setSuccess] = useState<CheckoutResult | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const checkoutInFlight = useRef(false);
  const returnInFlight = useRef(false);
  const readGeneration = useRef(0);
  const reconcileNextRead = useRef(false);
  const [confirmReturnId, setConfirmReturnId] = useState<string | null>(null);
  const [returnId, setReturnId] = useState<string | null>(null);
  const [uncertainReturnId, setUncertainReturnId] = useState<string | null>(null);
  const [returnError, setReturnError] = useState('');
  const [returnSuccess, setReturnSuccess] = useState<ReturnedLoan | null>(null);
  const confirmReturnButton = useRef<HTMLButtonElement>(null);
  const returnAlert = useRef<HTMLDivElement>(null);
  const loansHeading = useRef<HTMLHeadingElement>(null);
  const restoreReturnFocus = useRef<string | null>(null);

  useEffect(() => {
    if (integrated && (!active || task !== 'requests')) setConfirmId(null);
    if (integrated && (!active || task !== 'loans') && !returnInFlight.current) setConfirmReturnId(null);
  }, [active, integrated, task]);

  useEffect(() => { if (active && returnError) returnAlert.current?.focus(); }, [returnError]);
  useEffect(() => { if (active && (!integrated || task === 'loans') && returnSuccess) loansHeading.current?.focus(); }, [returnSuccess]);

  useEffect(() => {
    if (integrated && (!active || !['requests', 'loans'].includes(task ?? ''))) return;
    let current = true;
    const generation = ++readGeneration.current;
    const reconcile = reconcileNextRead.current;
    reconcileNextRead.current = false;

    setLoading(true);
    setLoadError('');

    const requestPath =
      filter === 'PENDING' && !detailId
        ? '/custodian/borrow-requests?status=PENDING'
        : '/custodian/borrow-requests';

    const requestLoad = integrated && task === 'loans'
      ? Promise.resolve(null)
      : detailId
        ? request<CustodianRequest>(`/custodian/borrow-requests/${encodeURIComponent(detailId)}`).then(item => ({ items: [item] }))
        : request<{ items: CustodianRequest[] }>(requestPath);
    const loanLoad = integrated && task === 'requests'
      ? Promise.resolve(null)
      : request<{ items: CustodianLoan[] }>('/custodian/loans');

    Promise.all([requestLoad, loanLoad])
      .then(([requestData, loanData]) => {
        if (!current || generation !== readGeneration.current) return;

        if (requestData) { setRequests(requestData.items); if (reconcile) setUncertainId(null); }
        if (loanData) { setLoans(loanData.items); if (reconcile) setUncertainReturnId(null); }
      })
      .catch(error => {
        if (!current || generation !== readGeneration.current) return;

        if (error instanceof ApiError && error.status === 401) {
          retry();
        }

        setLoadError(messageFromError(error));
      })
      .finally(() => {
        if (current && generation === readGeneration.current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [filter, refreshVersion, active, detailId, task]);

  function refresh() {
    if (checkoutInFlight.current || returnInFlight.current) return;

    reconcileNextRead.current = true;

    setConfirmId(null);
    if (!uncertainId) setActionError('');
    setConfirmReturnId(null);
    if (!uncertainReturnId) setReturnError('');
    setRefreshVersion(version => version + 1);
  }

  async function checkout(requestId: string) {
    if (
      checkoutInFlight.current || returnInFlight.current ||
      uncertainId === requestId
    ) {
      return;
    }

    checkoutInFlight.current = true;
    readGeneration.current++;

    setCheckoutId(requestId);
    setConfirmId(null);
    setActionError('');
    setSuccess(null);

    try {
      const result = await request<CheckoutResult>(
        `/custodian/borrow-requests/${encodeURIComponent(requestId)}/checkout`,
        {
          body: {},
          csrf: session?.csrfToken
        }
      );

      setSuccess(result);
      setRefreshVersion(version => version + 1);
      onCheckout?.();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        retry();
      }

      const uncertain =
        !(error instanceof ApiError) ||
        error.status === 0 ||
        error.status >= 500 || (error.status >= 200 && error.status < 300);

      if (uncertain) {
        setUncertainId(requestId);
      }

      setActionError(
        messageFromError(error) +
        (uncertain
          ? ' The checkout result is uncertain. Refresh and review the request and active Loans before trying again.'
          : '')
      );
    } finally {
      checkoutInFlight.current = false;
      setCheckoutId(null);
    }
  }

  async function returnLoan(loanId: string) {
    if (checkoutInFlight.current || returnInFlight.current || uncertainReturnId === loanId) return;
    returnInFlight.current = true;
    readGeneration.current++;
    setReturnId(loanId);
    setReturnError('');
    setReturnSuccess(null);
    setSuccess(null);
    try {
      const result = await request<ReturnedLoan>(
        `/custodian/loans/${encodeURIComponent(loanId)}/return`,
        { body: {}, csrf: session?.csrfToken }
      );
      setConfirmReturnId(null);
      setReturnSuccess(result);
      setRefreshVersion(version => version + 1);
      setHistoryVersion(version => version + 1);
      onReturned?.();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) retry();
      const uncertain = !(error instanceof ApiError) || error.status === 0 || error.status >= 500 || (error.status >= 200 && error.status < 300);
      if (uncertain) setUncertainReturnId(loanId);
      setConfirmReturnId(null);
      setReturnError(messageFromError(error) + (uncertain
        ? ' The return result is uncertain. Refresh records and review the Loan before trying again.' : ''));
    } finally {
      returnInFlight.current = false;
      setReturnId(null);
    }
  }

  const busy = checkoutId !== null || returnId !== null;

  return (
    <section
      className="custodian-workspace"
      aria-labelledby="custodian-heading"
    >
      <header className="custodian-header" hidden={integrated && (task === 'inventory' || task === 'history')}>
        <div>
          <h2 id="custodian-heading">{integrated ? task === 'inventory' ? 'Inventory Administration' : task === 'history' ? 'Completed History' : task === 'loans' ? 'Loan operations' : 'Request operations' : 'Custodian Workspace'}</h2>
          <p>
            {task === 'loans'
              ? 'Monitor active and overdue loans, and process equipment returns.'
              : task === 'requests'
                ? 'Review borrowing requests and check out available equipment.'
                : 'Review borrowing requests, check out equipment and monitor active Loans.'}
          </p>
        </div>

        <button
          type="button"
          className="secondary-button"
          onClick={refresh}
          disabled={busy || loading}
        >
          Refresh records
        </button>
      </header>

      {!integrated && <button type="button" className="custodian-button" onClick={() => {
        setInventoryActive(true);
        const heading = document.getElementById('inventory-heading'); heading?.focus(); heading?.scrollIntoView?.({ block: 'start' });
      }}>Manage Inventory</button>}
      {!integrated && <button type="button" className="custodian-button" onClick={() => setHistoryActive(value => !value)} aria-expanded={historyActive}>Completed History</button>}
      {(historyActive || historyVisited || task === 'history') && <div className="custodian-history" hidden={integrated && task !== 'history'}><CompletedHistory role="CUSTODIAN" active={!integrated ? historyActive : task === 'history'} refreshVersion={historyVersion} /></div>}

      {success && (
        <div className="custodian-success" role="status">
          <strong>Checkout successful</strong>
          <p>
            {success.request.asset.assetCode} was checked out
            to {success.request.borrower.displayName}.
          </p>
          <p className="custodian-record-id">
            Request: {success.request.id}
          </p>
          <p className="custodian-record-id">
            Active Loan: {success.loan.id}
          </p>
        </div>
      )}

      {returnSuccess && (
        <div className="custodian-success" role="status">
          <strong>Return successful</strong>
          <p>{returnSuccess.asset.assetCode} was returned by {returnSuccess.borrower.displayName}.</p>
        </div>
      )}
      {returnError && (
        <div className="custodian-error" role="alert" ref={returnAlert} tabIndex={-1}>
          <strong>Return could not be confirmed</strong>
          <p>{returnError}</p>
        </div>
      )}

      {actionError && (
        <div className="custodian-error" role="alert">
          <strong>Checkout could not be confirmed</strong>
          <p>{actionError}</p>
        </div>
      )}

      {(!integrated || task === 'requests' || task === 'loans') && <>
        {loading && (
          <p role="status" className="custodian-muted">
            Loading Custodian records...
          </p>
        )}

        {loadError && (
          <div className="custodian-error" role="alert">
            <p>{loadError}</p>
            <button
              type="button"
              className="custodian-button"
              onClick={refresh}
            >
              Try again
            </button>
          </div>
        )}

      </>}

      <RequestsPage {...{ integrated, task, filter, setFilter, busy, loading, loadError, requests, detailId: task === 'requests' ? detailId : undefined, confirmId, checkoutId, uncertainId, setConfirmId, setActionError, checkout, onNavigate }} />
      <LoansPage {...{ integrated, task, detailId: task === 'loans' ? detailId : undefined, loading, loadError, loans, loansHeading, confirmReturnId, returnId, confirmReturnButton, busy, returnLoan, restoreReturnFocus, setConfirmReturnId, uncertainReturnId, setConfirmId, setActionError, setReturnError, onNavigate }} />
      <div hidden={integrated && task !== 'inventory'}><InventoryAdministration page={inventoryPage} onNavigate={onInventoryNavigate} visible={!integrated || task === 'inventory'} active={inventoryActive || inventoryVisited || task === 'inventory'} onChanged={() => { onInventoryChanged?.(); setRefreshVersion(value => value + 1); setHistoryVersion(value => value + 1); }} /></div>
    </section>
  );
}
