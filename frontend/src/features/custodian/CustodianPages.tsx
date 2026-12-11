import { useRef, type Dispatch, type SetStateAction, type RefObject } from 'react';
import { CheckoutDialog } from './CheckoutDialog';
import type { Task } from '../../app/routes';
import type { CustodianRequest, CustodianLoan, Filter } from './CustodianWorkspace';
import { formatBangkok } from '../loans/LoanTiming';
export type CustodianPage = { task: 'requests' | 'loans'; id?: string };
interface RequestProps { integrated: boolean; task?: Task; filter: Filter; setFilter: Dispatch<SetStateAction<Filter>>; busy: boolean; loading: boolean; loadError: string; requests: CustodianRequest[]; detailId?: string; confirmId: string | null; checkoutId: string | null; uncertainId: string | null; setConfirmId: Dispatch<SetStateAction<string | null>>; setActionError: Dispatch<SetStateAction<string>>; checkout: (id: string) => Promise<void>; onNavigate?: (page: CustodianPage) => void }
function displayDate(value: string) { return new Date(value).toLocaleString(); }
export function RequestsPage({integrated, task, filter, setFilter, busy, loading, loadError, requests, detailId, confirmId, checkoutId, uncertainId, setConfirmId, setActionError, checkout, onNavigate}: RequestProps) { const restoreFocus = useRef<string | null>(null); return (
      <section
        className="custodian-section"
        hidden={integrated && task !== 'requests'}
        aria-labelledby="queue-heading"
      >
        {onNavigate && detailId && <button type="button" className="custodian-button custodian-back" onClick={() => onNavigate({ task: 'requests' })}>Back to Requests</button>}<div className="custodian-section-header">
          <div>
            <h3 id="queue-heading">Borrowing Requests</h3>
            <p>
              Only pending requests for available equipment can be checked out.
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
                  className={`custodian-card${!detailId && onNavigate ? ' custodian-summary' : ''}`}
                  key={item.id}
                  data-testid={`request-${item.id}`}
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

                    {(detailId || !onNavigate) && item.fulfilledAt && (
                      <div>
                        <dt>Fulfilled</dt>
                        <dd>
                          <time dateTime={item.fulfilledAt}>
                            {displayDate(item.fulfilledAt)}
                          </time>
                        </dd>
                      </div>
                    )}
                    {(detailId || !onNavigate) && item.cancelledAt && (
                      <div>
                        <dt>Cancelled</dt>
                        <dd><time dateTime={item.cancelledAt}>{displayDate(item.cancelledAt)}</time></dd>
                      </div>
                    )}
                  </dl>

                  {(detailId || !onNavigate) && <p className="custodian-record-id">
                    Request ID: {item.id}
                  </p>}

                  {((onNavigate && !detailId) || item.status === 'PENDING') && (
                    <footer className="custodian-actions custodian-card-footer">
                      {item.status === 'PENDING' && <>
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
                      </>}
                      <div className="custodian-action-buttons">
                        {onNavigate && !detailId && <button type="button" className="custodian-button" onClick={() => onNavigate({ task: 'requests', id: item.id })}>View Request details</button>}
                        {item.status === 'PENDING' && <>
                          {confirming ? (
                            <CheckoutDialog visible={!integrated || task === 'requests'} label={`Confirm checkout of ${item.asset.assetCode}`} onCancel={() => { if (!busy) { restoreFocus.current = item.id; setConfirmId(null); } }}>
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
                                data-safe-action
                                onClick={() => { restoreFocus.current = item.id; setConfirmId(null); }}
                                disabled={busy}
                              >
                                Cancel
                              </button>
                            </CheckoutDialog>
                          ) : (
                            <button
                              type="button"
                              className="custodian-primary"
                              ref={node => { if (node && restoreFocus.current === item.id) { node.focus(); restoreFocus.current = null; } }}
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
                        </>}
                      </div>
                    </footer>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

); }
interface LoanProps { integrated: boolean; task?: Task; detailId?: string; loading: boolean; loadError: string; loans: CustodianLoan[]; loansHeading: RefObject<HTMLHeadingElement | null>; confirmReturnId: string | null; returnId: string | null; confirmReturnButton: RefObject<HTMLButtonElement | null>; busy: boolean; returnLoan: (id: string) => Promise<void>; restoreReturnFocus: RefObject<string | null>; setConfirmReturnId: Dispatch<SetStateAction<string | null>>; uncertainReturnId: string | null; setConfirmId: Dispatch<SetStateAction<string | null>>; setActionError: Dispatch<SetStateAction<string>>; setReturnError: Dispatch<SetStateAction<string>>; onNavigate?: (page: CustodianPage) => void }
export function LoansPage({integrated, task, detailId, loading, loadError, loans, loansHeading, confirmReturnId, returnId, confirmReturnButton, busy, returnLoan, restoreReturnFocus, setConfirmReturnId, uncertainReturnId, setConfirmId, setActionError, setReturnError, onNavigate}: LoanProps) { return (
      <section
        className="custodian-section"
        hidden={integrated && task !== 'loans'}
        aria-labelledby="loans-heading"
      >
        {onNavigate && detailId && <button type="button" className="custodian-button custodian-back" onClick={() => onNavigate({ task: 'loans' })}>Back to Loans</button>}<div className="custodian-section-header">
          <div>
            <h3 id="loans-heading" ref={loansHeading} tabIndex={-1}>Active Loans</h3>
            <p>
              Equipment currently on loan to borrowers.
            </p>
          </div>
        </div>

        {!loading && !loadError && detailId && !loans.some(loan => loan.id === detailId) && <p>Active Loan not found.</p>}
        {!loading && !loadError && !detailId && loans.length === 0 && (
          <div className="custodian-empty">
            <p>No active Loans.</p>
          </div>
        )}

        {!loading && !loadError && loans.length > 0 && (
          <ul className="custodian-loan-list">
            {loans.filter(loan => !detailId || loan.id === detailId).map(loan => (
              <li key={loan.id} data-testid={`loan-${loan.id}`} className="custodian-loan" data-loan-status={typeof loan.overdue === 'boolean' ? (loan.overdue ? 'overdue' : 'active') : undefined}>
                <div className="custodian-card-header">
                  <div>
                    <h4>{loan.asset.assetCode}</h4>
                    <p>{loan.asset.modelName}</p>
                  </div>
                  <span className={`custodian-status ${typeof loan.overdue === 'boolean' ? (loan.overdue ? 'overdue' : 'active') : 'cancelled'}`} aria-label={`Loan status: ${typeof loan.overdue === 'boolean' ? (loan.overdue ? 'OVERDUE' : 'ACTIVE') : 'Unavailable'}`}>
                    {typeof loan.overdue === 'boolean' ? (loan.overdue ? 'OVERDUE' : 'ACTIVE') : 'Unavailable'}
                  </span>
                </div>
                <dl className="custodian-details">
                  <div><dt>Borrower</dt><dd>{loan.borrower.displayName}</dd></div>
                  <div>
                    <dt>Checked out (Bangkok time)</dt>
                    <dd>{loan.checkedOutAt ? <time dateTime={loan.checkedOutAt}>{formatBangkok(loan.checkedOutAt)}</time> : 'Unavailable'}</dd>
                  </div>
                  <div>
                    <dt>Due (Bangkok time)</dt>
                    <dd>{loan.dueAt ? <time dateTime={loan.dueAt}>{formatBangkok(loan.dueAt)}</time> : 'Unavailable'}</dd>
                  </div>
                  {detailId && <>
                    <div><dt>Category</dt><dd>{loan.asset.category}</dd></div>
                    <div><dt>Serviceability</dt><dd>{loan.asset.serviceability}</dd></div>
                  </>}
                </dl>
                {(detailId || !onNavigate) && <p className="custodian-record-id">
                  Loan ID: {loan.id}
                </p>}
                <footer className="custodian-actions custodian-card-footer" aria-busy={returnId === loan.id}>
                  {uncertainReturnId === loan.id && <p className="custodian-muted">Refresh records to confirm the Loan state before another return attempt.</p>}
                  <div className="custodian-action-buttons">
                    {onNavigate && !detailId && <button type="button" className="custodian-button" onClick={() => onNavigate({ task: 'loans', id: loan.id })}>View Loan details</button>}

                    {confirmReturnId === loan.id ? (
                      <CheckoutDialog visible={!integrated || task === 'loans'} busy={busy} label={`Confirm return of ${loan.asset.assetCode}`} onCancel={() => { restoreReturnFocus.current = loan.id; setConfirmReturnId(null); }}>
                        <p>Confirm return of {loan.asset.assetCode} ({loan.asset.modelName}) from {loan.borrower.displayName}, checked out {formatBangkok(loan.checkedOutAt)} Bangkok time?</p>
                        <button type="button" className="custodian-primary" ref={confirmReturnButton}
                          disabled={busy} onClick={() => void returnLoan(loan.id)}>
                          {returnId === loan.id ? 'Returning...' : 'Confirm return'}
                        </button>
                        <button type="button" className="custodian-button" data-safe-action disabled={busy} onClick={() => {
                          restoreReturnFocus.current = loan.id;
                          setConfirmReturnId(null);
                        }}>Cancel</button>
                      </CheckoutDialog>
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
                  </div>
                </footer>
              </li>
            ))}
          </ul>
        )}
      </section>
); }
