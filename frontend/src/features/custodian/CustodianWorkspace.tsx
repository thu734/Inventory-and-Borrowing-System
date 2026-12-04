import { InventoryAdministration } from '../inventory/InventoryAdministration';

import { useEffect, useRef, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import './custodian.css';
import { formatBangkok, LoanTiming } from '../loans/LoanTiming';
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

interface CustodianRequest {
  id: string;
  borrower: {
    id: string;
    displayName: string;
  };
  status: RequestStatus;
  createdAt: string;
  fulfilledAt: string | null;
  asset: CustodianAsset;
}

interface CustodianLoan {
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

type Filter = 'PENDING' | 'ALL';

function displayDate(value: string): string {
  return new Date(value).toLocaleString();
}

function messageFromError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Unable to complete this operation.';
}

export function CustodianWorkspace({ onCheckout, onReturned, onInventoryChanged, task, active = true, detailId }: { task?: Task; active?: boolean; detailId?: string; onCheckout?: () => void; onReturned?: () => void; onInventoryChanged?: () => void } = {}) {
  const { session, retry } = useAuth();

  const [inventoryActive, setInventoryActive] = useState(false);
  const [inventoryVisited, setInventoryVisited] = useState(false);
  const [historyVisited, setHistoryVisited] = useState(false);
  const integrated = task !== undefined || !active;
  useEffect(() => { setConfirmId(null); if (!returnInFlight.current) setConfirmReturnId(null); }, [active, task]);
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
  const [confirmReturnId, setConfirmReturnId] = useState<string | null>(null);
  const [returnId, setReturnId] = useState<string | null>(null);
  const [uncertainReturnId, setUncertainReturnId] = useState<string | null>(null);
  const [returnError, setReturnError] = useState('');
  const [returnSuccess, setReturnSuccess] = useState<ReturnedLoan | null>(null);
  const confirmReturnButton = useRef<HTMLButtonElement>(null);
  const returnAlert = useRef<HTMLDivElement>(null);
  const loansHeading = useRef<HTMLHeadingElement>(null);
  const restoreReturnFocus = useRef<string | null>(null);

  useEffect(() => { if (active && confirmReturnId) confirmReturnButton.current?.focus(); }, [confirmReturnId]);
  useEffect(() => { if (active && returnError) returnAlert.current?.focus(); }, [returnError]);
  useEffect(() => { if (active && (!integrated || task === 'loans') && returnSuccess) loansHeading.current?.focus(); }, [returnSuccess]);

  useEffect(() => {
    if (integrated && (!active || !['requests', 'loans'].includes(task ?? ''))) return;
    let current = true;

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
        if (!current) return;

        if (requestData) setRequests(requestData.items);
        if (loanData) setLoans(loanData.items);
      })
      .catch(error => {
        if (!current) return;

        if (error instanceof ApiError && error.status === 401) {
          retry();
        }

        setLoadError(messageFromError(error));
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [filter, refreshVersion, active, detailId, task]);

  function refresh() {
    if (checkoutInFlight.current || returnInFlight.current) return;

    setConfirmId(null);
    setUncertainId(null);
    setActionError('');
    setConfirmReturnId(null);
    setUncertainReturnId(null);
    setReturnError('');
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
            Review borrowing requests, check out equipment
            and monitor active Loans.
          </p>
        </div>

        <button
          type="button"
          className="custodian-button"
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

      <section
        className="custodian-section"
        hidden={integrated && task !== 'requests'}
        aria-labelledby="queue-heading"
      >
        <div className="custodian-section-header">
          <div>
            <h3 id="queue-heading">Borrowing Requests</h3>
            <p>
              Review requests and select eligible equipment
              for checkout.
            </p>
          </div>

          <div
            className="custodian-filters"
            role="group"
            aria-label="Request status filter"
          >
            <button
              type="button"
              className={filter === 'PENDING' ? 'selected' : ''}
              aria-pressed={filter === 'PENDING'}
              onClick={() => setFilter('PENDING')}
              disabled={busy}
            >
              Pending
            </button>

            <button
              type="button"
              className={filter === 'ALL' ? 'selected' : ''}
              aria-pressed={filter === 'ALL'}
              onClick={() => setFilter('ALL')}
              disabled={busy}
            >
              All requests
            </button>
          </div>
        </div>

        {!loading && !loadError && requests.length === 0 && (
          <div className="custodian-empty">
            <p>
              {filter === 'PENDING'
                ? 'No pending requests.'
                : 'No borrowing requests found.'}
            </p>
          </div>
        )}

        {!loading && !loadError && requests.length > 0 && (
          <div className="custodian-grid">
            {requests.filter(item => !detailId || item.id === detailId).map(item => {
              const eligible =
                item.status === 'PENDING' &&
                item.asset.available;

              const confirming = confirmId === item.id;
              const checkingOut = checkoutId === item.id;
              const uncertain = uncertainId === item.id;

              return (
                <article
                  className="custodian-card"
                  key={item.id}
                >
                  <div className="custodian-card-header">
                    <div>
                      <h4>{item.asset.assetCode}</h4>
                      <p>{item.asset.modelName}</p>
                    </div>

                    <span
                      className={
                        `custodian-status ${item.status.toLowerCase()}`
                      }
                    >
                      {item.status}
                    </span>
                  </div>

                  <dl className="custodian-details">
                    <div>
                      <dt>Borrower</dt>
                      <dd>{item.borrower.displayName}</dd>
                    </div>

                    <div>
                      <dt>Category</dt>
                      <dd>{item.asset.category}</dd>
                    </div>

                    <div>
                      <dt>Requested</dt>
                      <dd>
                        <time dateTime={item.createdAt}>
                          {displayDate(item.createdAt)}
                        </time>
                      </dd>
                    </div>

                    <div>
                      <dt>Serviceability</dt>
                      <dd>{item.asset.serviceability}</dd>
                    </div>

                    <div>
                      <dt>Availability</dt>
                      <dd>
                        {item.asset.available
                          ? 'Available'
                          : 'Unavailable'}
                      </dd>
                    </div>

                    {item.fulfilledAt && (
                      <div>
                        <dt>Fulfilled</dt>
                        <dd>
                          <time dateTime={item.fulfilledAt}>
                            {displayDate(item.fulfilledAt)}
                          </time>
                        </dd>
                      </div>
                    )}
                  </dl>

                  <p className="custodian-record-id">
                    Request ID: {item.id}
                  </p>

                  {item.status === 'PENDING' && (
                    <div className="custodian-actions">
                      {confirming ? (
                        <>
                          <p className="custodian-confirm-text">
                            Confirm checkout of {item.asset.assetCode}
                            {' '}to {item.borrower.displayName}?
                          </p>

                          <button
                            type="button"
                            className="custodian-primary"
                            onClick={() => void checkout(item.id)}
                            disabled={busy || uncertain}
                          >
                            Confirm checkout
                          </button>

                          <button
                            type="button"
                            className="custodian-button"
                            onClick={() => setConfirmId(null)}
                            disabled={busy}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="custodian-primary"
                          onClick={() => {
                            setActionError('');
                            setConfirmId(item.id);
                          }}
                          disabled={
                            busy ||
                            loading ||
                            !eligible ||
                            uncertain
                          }
                        >
                          {checkingOut
                            ? 'Checking out...'
                            : eligible
                              ? 'Checkout'
                              : 'Checkout unavailable'}
                        </button>
                      )}

                      {!eligible && (
                        <p className="custodian-muted">
                          This request cannot be checked out
                          until the equipment is available.
                        </p>
                      )}

                      {uncertain && (
                        <p className="custodian-muted">
                          Review the latest request and Loan
                          state before another attempt.
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section
        className="custodian-section"
        hidden={integrated && task !== 'loans'}
        aria-labelledby="loans-heading"
      >
        <div className="custodian-section-header">
          <div>
            <h3 id="loans-heading" ref={loansHeading} tabIndex={-1}>Active Loans</h3>
            <p>
              Equipment currently checked out to Borrowers.
            </p>
          </div>
        </div>

        {!loading && !loadError && loans.length === 0 && (
          <div className="custodian-empty">
            <p>No active Loans.</p>
          </div>
        )}

        {!loading && !loadError && loans.length > 0 && (
          <ul className="custodian-loan-list">
            {loans.map(loan => (
              <li key={loan.id} className="custodian-loan">
                <div>
                  <strong>{loan.asset.assetCode}</strong>
                  <p>{loan.asset.modelName}</p>
                  <p>
                    Borrower: {loan.borrower.displayName}
                  </p>
                  <LoanTiming checkedOutAt={loan.checkedOutAt} dueAt={loan.dueAt} overdue={loan.overdue} />
                  <p className="custodian-record-id">
                    Loan ID: {loan.id}
                  </p>
                </div>

                <div className="custodian-actions" aria-busy={returnId === loan.id}>
                  {confirmReturnId === loan.id ? (
                    <>
                      <p>Confirm return of {loan.asset.assetCode} ({loan.asset.modelName}) from {loan.borrower.displayName}, checked out {formatBangkok(loan.checkedOutAt)} Bangkok time?</p>
                      <button type="button" className="custodian-primary" ref={confirmReturnButton}
                        disabled={busy} onClick={() => void returnLoan(loan.id)}>
                        {returnId === loan.id ? 'Returning...' : 'Confirm return'}
                      </button>
                      <button type="button" className="custodian-button" disabled={busy} onClick={() => {
                        restoreReturnFocus.current = loan.id;
                        setConfirmReturnId(null);
                      }}>Cancel</button>
                    </>
                  ) : (
                    <button type="button" className="custodian-primary"
                      ref={node => {
                        if (node && restoreReturnFocus.current === loan.id) {
                          node.focus(); restoreReturnFocus.current = null;
                        }
                      }}
                      disabled={busy || loading || uncertainReturnId === loan.id}
                      onClick={() => { setConfirmId(null); setActionError(''); setReturnError(''); setConfirmReturnId(loan.id); }}>
                      Return
                    </button>
                  )}
                  {uncertainReturnId === loan.id && <p>Refresh records to confirm the Loan state before another return attempt.</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div hidden={integrated && task !== 'inventory'}><InventoryAdministration visible={!integrated || task === 'inventory'} active={inventoryActive || inventoryVisited || task === 'inventory'} onChanged={() => { onInventoryChanged?.(); setRefreshVersion(value => value + 1); setHistoryVersion(value => value + 1); }} /></div>
    </section>
  );
}
