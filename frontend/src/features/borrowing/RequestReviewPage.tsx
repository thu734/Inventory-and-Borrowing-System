import type { SelectedAsset } from './BorrowerWorkspace';
import type { OwnRecord } from './BorrowerPages';
export function RequestReviewPage({ asset, ready, busy, uncertain, saved, loadError, error, submit, retry, viewSaved }: {
  asset: SelectedAsset | null; ready: boolean; busy: boolean; uncertain?: boolean; saved?: OwnRecord;
  loadError: string; error?: string; submit: () => void; retry: () => void; viewSaved: (id: string) => void;
}) {
  return <section className="request-review-page" aria-labelledby="request-title"><nav className="wp05-breadcrumb" aria-label="Request breadcrumb"><a href="#/equipment">Back to equipment</a></nav>
    <h2 id="request-title" className="wp05-request-heading">Request selected Asset</h2>
    <p className="catalog-notice">A pending request does not reserve equipment or guarantee checkout.</p>
    {!asset ? <p role="alert">Select a valid Asset from the equipment catalog.</p> : <>
      {ready && <div className="request-asset-summary"><h3>{asset.modelName}</h3><p className="wp05-code">{asset.assetCode}</p><dl className="equipment-facts"><div><dt>Category</dt><dd>{asset.category}</dd></div><div><dt>Serviceability</dt><dd>{asset.serviceability}</dd></div><div><dt>Borrowing availability</dt><dd>{asset.available ? 'Available' : 'Unavailable'}</dd></div></dl></div>}
      {!ready && !loadError && <p role="status">Checking current equipment availability…</p>}
      {loadError && <div><p role="alert">{loadError}</p><button type="button" className="secondary-button" onClick={retry}>Retry equipment check</button></div>}
      {ready && asset.available === false && <p role="alert">This equipment is currently unavailable. Review your requests or return to Equipment.</p>}
      {saved ? <div role="status"><p>Request saved — {saved.status}</p><button onClick={() => viewSaved(saved.id)}>View saved request</button></div> : <form onSubmit={event => { event.preventDefault(); submit(); }} aria-busy={busy}>
        <button className="primary-button" disabled={busy || uncertain || !ready || asset.available === false} type="submit">{busy ? 'Submitting…' : 'Submit request'}</button>
      </form>}
    </>}
    {error && <div><p role="alert" className="error">{error}</p><div className="wp05-recovery-links"><button type="button" className="secondary-button" onClick={retry}>Refresh selected equipment</button><a href="#/my-requests">Review My Requests</a></div></div>}
  </section>;
}
