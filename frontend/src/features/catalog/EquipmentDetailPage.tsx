import { useEffect, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import { Feedback } from '../../components/Feedback';
export interface EquipmentAsset { id: string; assetCode: string; modelName: string; category: string; serviceability: string; available: boolean }
export function EquipmentDetailPage({ id, canBorrow, active = true, refreshVersion = 0 }: { id: string; canBorrow: boolean; active?: boolean; refreshVersion?: number }) {
  const { retry } = useAuth();
  const [asset, setAsset] = useState<EquipmentAsset | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [missing, setMissing] = useState(false), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) return;
    let current = true; setLoading(true); setAsset(null); setError(''); setMissing(false);
    request<EquipmentAsset>(`/assets/${id}`).then(value => { if (current) setAsset(value); }).catch(error => {
      if (!current) return;
      if (error instanceof ApiError && error.status === 401) retry();
      setMissing(error instanceof ApiError && error.status === 404);
      setError(error instanceof Error ? error.message : 'Unable to load equipment.');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [id, active, refreshVersion, attempt]);
  return <section className="equipment-detail-page" aria-label="Equipment details">
    <nav className="wp05-breadcrumb" aria-label="Equipment breadcrumb"><a href="#/equipment">Back to equipment</a><span aria-hidden="true"> / </span><span>Equipment details</span></nav>
    {loading && <p role="status">Loading equipment details…</p>}
    {error && <Feedback title={missing ? 'Equipment not found' : 'Equipment could not be loaded'} error><p>{error}</p>{!missing && <button onClick={() => setAttempt(value => value + 1)}>Retry equipment details</button>}</Feedback>}
    {!loading && asset && <div className="equipment-detail-layout"><div className="equipment-detail-panel">
      <h2>{asset.modelName}</h2>
      <dl className="equipment-facts"><div><dt>Asset code</dt><dd>{asset.assetCode}</dd></div><div><dt>Category</dt><dd>{asset.category}</dd></div>
        <div><dt>Serviceability</dt><dd><span className={`wp05-badge ${asset.serviceability.toLowerCase()}`}>{asset.serviceability}</span></dd></div>
        <div><dt>Borrowing availability</dt><dd><span className={`wp05-badge ${asset.available ? 'available' : 'unavailable'}`}>{asset.available ? 'Available' : 'Unavailable'}</span></dd></div></dl>
    </div><aside className="equipment-detail-panel" aria-label="Equipment actions"><h2>{canBorrow ? 'Borrow this equipment' : 'Manage equipment'}</h2>
      {canBorrow ? <><p>{asset.available ? 'This Asset is currently available. A request does not reserve it; availability is checked again when submitting.' : 'This Asset is unavailable. It must be serviceable with no active Loan before a request can be made.'}</p>
        {asset.available && <a className="wp05-primary-link" href={`#/equipment/${asset.id}/request`}>Request equipment</a>}<a className="wp05-secondary-link" href="#/my-requests">My Requests</a></>
        : <><p>Maintain equipment through Inventory. Availability is determined by serviceability and active Loans.</p><a className="wp05-primary-link" href="#/inventory/assets">Open Inventory</a></>}
    </aside></div>}
  </section>;
}
