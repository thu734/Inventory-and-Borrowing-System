import type { SelectedAsset } from './BorrowerWorkspace';

export function RequestReviewPage({ selected, ready, error, saved, busy, uncertain, permitted, retry, submit, showSaved }: {
  selected: SelectedAsset | null; ready: boolean; error: string; saved?: { id: string; status?: string };
  busy: boolean; uncertain?: boolean; permitted: boolean; retry: () => void; submit: () => void; showSaved: (id: string) => void;
}) {
  return <section className="request-review" aria-labelledby="request-title">
    <h2 id="request-title">Request selected Asset</h2>
    {!selected ? <p role="alert">Select a valid Asset from the equipment catalog.</p> : <>
      <p>{selected.assetCode ?? selected.assetId}{selected.modelName ? ` — ${selected.modelName}` : ''}</p>
      <p>A PENDING request does not reserve equipment or guarantee checkout.</p>
      {!ready && !error && <p role="status">Checking current equipment availability…</p>}
      {error && <div><p role="alert">{error}</p><button type="button" onClick={retry}>Retry equipment check</button></div>}
      {ready && selected.available === false && <p role="alert">This equipment is currently unavailable. Review your requests or return to Equipment.</p>}
      {saved ? <div role="status"><p>Request saved — {saved.status}</p><button onClick={() => showSaved(saved.id)}>View saved request</button></div> :
        <form onSubmit={event => { event.preventDefault(); submit(); }} aria-busy={busy}>
          <button className="primary-button" disabled={busy || uncertain || !ready || !permitted || selected.available === false} type="submit">{busy ? 'Submitting…' : 'Submit request'}</button>
        </form>}
    </>}
  </section>;
}
