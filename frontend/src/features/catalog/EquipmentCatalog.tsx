
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { request } from '../../lib/api-client';
import { openBorrowRequest } from '../borrowing/BorrowerWorkspace';
import './catalog.css';

type Serviceability = 'SERVICEABLE' | 'MAINTENANCE' | 'RETIRED';

interface Asset {
  id: string;
  assetCode: string;
  modelName: string;
  category: string;
  serviceability: Serviceability;
  available: boolean;
}

interface AssetListResponse {
  items: Asset[];
}

export function EquipmentCatalog({ canBorrow, refreshVersion = 0, active = true, detailId, focusedNavigation = false }: { canBorrow: boolean; refreshVersion?: number; active?: boolean; detailId?: string; focusedNavigation?: boolean }) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const catalogSnapshot = useRef({ version: 0, items: [] as Asset[] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [availability, setAvailability] = useState('');
  const [path, setPath] = useState('/assets');
  const searchInput = useRef<HTMLInputElement>(null);
  const detailGeneration = useRef(0);

  const [selected, setSelected] = useState<Asset | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    setLoading(true);
    setError('');

    request<AssetListResponse>(path)
      .then(data => {
        if (!cancelled) {
          catalogSnapshot.current = { version: catalogSnapshot.current.version + 1, items: data.items };
          setAssets(data.items);
          setSelected(current => data.items.find(item => item.id === current?.id) ?? (detailId ? current : null));
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load equipment.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [path, refresh, refreshVersion, active]);

  useEffect(() => {
    if (active && detailId) void viewDetails(detailId, true);
  }, [active, detailId, refreshVersion]);

  async function viewDetails(assetId: string, force = false) {
    if (detailLoading && !force) return;
    if (force) detailGeneration.current++;

    if (selected?.id === assetId && !force) {
      setSelected(null);
      setDetailError('');
      return;
    }

    setSelected(null);
    setDetailError('');
    setDetailLoading(true);

    const snapshotVersion = catalogSnapshot.current.version;
    const generation = detailGeneration.current;
    try {
      const asset = await request<Asset>(
        `/assets/${encodeURIComponent(assetId)}`
      );
      if (generation !== detailGeneration.current) return;

      // A detail read started before a committed-return refresh must not restore stale availability.
      const latest = catalogSnapshot.current;
      setSelected(latest.version !== snapshotVersion
        ? latest.items.find(item => item.id === asset.id) ?? null : asset);
    } catch (err) {
      if (generation !== detailGeneration.current) return;
      setDetailError(
        err instanceof Error
          ? err.message
          : 'Unable to load equipment details.'
      );
    } finally {
      if (generation === detailGeneration.current) setDetailLoading(false);
    }
  }

  function reload() {
    setSelected(null);
    setDetailError('');
    setRefresh(value => value + 1);
  }

  function apply(nextPath: string) {
    detailGeneration.current++;
    setSelected(null);
    setDetailError('');
    setPath(nextPath);
    setRefresh(value => value + 1);
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category) params.set('category', category);
    if (availability) params.set('available', availability);
    const encoded = params.toString();
    apply(encoded ? `/assets?${encoded}` : '/assets');
  }

  return (
    <section className="equipment-catalog" aria-labelledby="catalog-title">
      <h2 id="catalog-title">Equipment Catalog</h2>

      <p className="muted">
        Browse department equipment and check its availability.
      </p>

      <form className="catalog-filters" onSubmit={submitFilters} role="search">
        <div><label htmlFor="catalog-query">Search equipment</label>
          <input id="catalog-query" ref={searchInput} type="search" maxLength={120} value={query} onChange={event => setQuery(event.target.value)} /></div>
        <div><label htmlFor="catalog-category">Category</label>
          <input id="catalog-category" aria-describedby="catalog-category-help" maxLength={80} value={category} onChange={event => setCategory(event.target.value)} /><small id="catalog-category-help">Enter an exact category.</small></div>
        <div><label htmlFor="catalog-availability">Availability</label>
          <select id="catalog-availability" value={availability} onChange={event => setAvailability(event.target.value)}>
            <option value="">All</option><option value="true">Available only</option><option value="false">Unavailable only</option>
          </select></div>
        <button type="submit" className="primary-button">Search</button>
        <button type="button" className="secondary-button" onClick={() => {
          setQuery(''); setCategory(''); setAvailability(''); apply('/assets'); searchInput.current?.focus();
        }}>Clear filters</button>
      </form>

      <button
        type="button"
        className="secondary-button"
        onClick={reload}
        disabled={loading || detailLoading}
      >
        Refresh Equipment
      </button>

      {loading && (
        <p role="status">Loading equipment...</p>
      )}

      {error && (
        <div><p role="alert" className="error">{error}</p>
          <button type="button" onClick={reload}>Retry catalog</button></div>
      )}

      {!loading && !error && assets.length === 0 && (
        <p>{path === '/assets' ? 'No equipment is currently listed.' : 'No equipment matches your filters.'}</p>
      )}

      {!loading && !error && assets.length > 0 && (
        <ul className="equipment-list">
          {assets.map(asset => (
            <li key={asset.id} className="equipment-item">
              <h3>{asset.modelName}</h3>

              <p>
                <strong>Asset Code:</strong> {asset.assetCode}
              </p>

              <p>
                <strong>Category:</strong> {asset.category}
              </p>

              <p>
                <strong>Condition:</strong> {asset.serviceability}
              </p>

              <p>
                <strong>Availability:</strong>{' '}
                {asset.available ? 'Available' : 'Unavailable'}
              </p>

              {focusedNavigation ? <a href={`#/equipment/${asset.id}`}>View Details</a> : <button
                type="button"
                className="secondary-button"
                onClick={() => void viewDetails(asset.id)}
                disabled={detailLoading}
              >
                {selected?.id === asset.id
                  ? 'Hide Details'
                  : 'View Details'}
              </button>}

{canBorrow && asset.available && (
  <button
    type="button"
    className="primary-button"
    onClick={() =>
      openBorrowRequest({
        assetId: asset.id,
        assetCode: asset.assetCode,
        modelName: asset.modelName,
        category: asset.category
      })
    }
  >
    Request {asset.assetCode}
  </button>
)}

            </li>
          ))}
        </ul>
      )}

      {detailLoading && (
        <p role="status">Loading equipment details...</p>
      )}

      {detailError && (
        <p role="alert" className="error">{detailError}</p>
      )}

      {selected && (
        <section className="equipment-detail" aria-label="Equipment details">
          <h3>Equipment Details</h3>

          <p><strong>Model:</strong> {selected.modelName}</p>
          <p><strong>Asset Code:</strong> {selected.assetCode}</p>
          <p><strong>Category:</strong> {selected.category}</p>
          <p><strong>Condition:</strong> {selected.serviceability}</p>
          <p>
            <strong>Status:</strong>{' '}
            {selected.available ? 'Available' : 'Unavailable'}
          </p>
        </section>
      )}
    </section>
  );
}
