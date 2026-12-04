import { useEffect, useState } from 'react';
import { ApiError, request } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import { openBorrowRequest } from '../borrowing/BorrowerWorkspace';
import './catalog.css';

interface Asset { id: string; assetCode: string; modelName: string; category: string; serviceability: string; available: boolean }
export function EquipmentDetailPage({ id, canBorrow, refreshVersion }: { id: string; canBorrow: boolean; refreshVersion: number }) {
  const { retry } = useAuth();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setAsset(null); setError(''); setLoading(true);
    request<Asset>(`/assets/${encodeURIComponent(id)}`).then(value => {
      if (current) setAsset(value);
    }).catch((e: unknown) => {
      if (!current) return;
      if (e instanceof ApiError && e.status === 401) retry();
      setError(e instanceof Error ? e.message : 'Unable to load equipment details.');
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [id, refreshVersion, attempt]);
  return <section className="equipment-detail" aria-label="Equipment details">
    <h2>Equipment Details</h2>
    {loading && <p role="status">Loading equipment details...</p>}
    {error && <div><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>Retry detail</button></div>}
    {asset && !loading && !error && <>
      <p><strong>Model:</strong> {asset.modelName}</p><p><strong>Asset Code:</strong> {asset.assetCode}</p>
      <p><strong>Category:</strong> {asset.category}</p><p><strong>Condition:</strong> {asset.serviceability}</p>
      <p><strong>Status:</strong> {asset.available ? 'Available' : 'Unavailable'}</p>
      {canBorrow && asset.available && <button type="button" onClick={() => openBorrowRequest({ assetId: id })}>Request {asset.assetCode}</button>}
    </>}
    <p><a href="#/equipment">Back to Equipment</a></p>
  </section>;
}
