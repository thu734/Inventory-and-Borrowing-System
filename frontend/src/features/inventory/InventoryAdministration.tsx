import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { request, ApiError } from '../../lib/api-client';
import { useAuth } from '../auth/AuthProvider';
import { CheckoutDialog } from '../custodian/CheckoutDialog';
import './inventory.css';
interface Model {
  id: string;
  name: string;
  category: string;
  description: string | null;
}
interface Asset {
  id: string;
  assetCode: string;
  modelName: string;
  category: string;
  serviceability: 'SERVICEABLE' | 'MAINTENANCE' | 'RETIRED';
  available: boolean;
}
const states = ['SERVICEABLE', 'MAINTENANCE', 'RETIRED'] as const;
export type InventoryPage = { kind: 'assets' | 'models' | 'asset-new' | 'model-new' } | { kind: 'asset-edit' | 'model-edit'; id: string };

// Shared by create/edit Model forms; only explicitly changed PATCH fields are sent.
function ModelForm({
  value,
  blocked,
  saving,
  save,
  cancel
}: {
  value?: Model;
  blocked: boolean;
  saving: boolean;
  save: (body: Record<string, string>) => Promise<boolean>;
  cancel?: () => void;
}) {
  const [name, setName] = useState(value?.name ?? '');
  const [category, setCategory] = useState(value?.category ?? '');
  const [description, setDescription] = useState(value?.description ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const prefix = value ? `edit-model-${value.id}` : 'new-model';
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (blocked) return;
    const fields = {
      name: name.trim(),
      category: category.trim(),
      description: description.trim()
    };
    const body: Record<string, string> = {};
    const invalid: Record<string, string> = {};
    for (const [key, limit, label] of [
      ['name', 120, 'Model name'],
      ['category', 80, 'Category'],
      ['description', 1000, 'Description']
    ] as const) {
      if (value && { name, category, description }[key] === (value[key] ?? '')) continue;
      if (!value && key === 'description' && !fields.description) continue;
      if (!fields[key] || fields[key].length > limit)
        invalid[key] = `${label} must contain 1–${limit} characters after trimming.`;
      else body[key] = fields[key];
    }
    setErrors(invalid);
    if (Object.keys(invalid).length) return;
    if (!Object.keys(body).length) {
      setErrors({ name: 'No changes to save.' });
      return;
    }
    if ((await save(body)) && !value) {
      setName('');
      setCategory('');
      setDescription('');
    }
  }
  return (
    <form
      aria-label={value ? 'Edit Model' : 'Create Model'}
      onSubmit={submit}
      noValidate
      aria-busy={saving}
    >
      <h4>{value ? `Edit Model: ${value.name}` : 'Create Model'}</h4>
      {(['name', 'category', 'description'] as const).map((key) => (
        <div key={key}>
          <label htmlFor={`${prefix}-${key}`}>
            {key === 'name'
              ? 'Model name'
              : key === 'category'
                ? 'Category'
                : 'Description (optional on creation)'}
          </label>
          <input
            id={`${prefix}-${key}`}
            autoFocus={!!value && key === 'name'}
            value={key === 'name' ? name : key === 'category' ? category : description}
            onChange={(e) =>
              (key === 'name' ? setName : key === 'category' ? setCategory : setDescription)(
                e.target.value
              )
            }
            disabled={blocked}
            aria-invalid={!!errors[key]}
            aria-describedby={errors[key] ? `${prefix}-${key}-error` : undefined}
          />
          {errors[key] && (
            <p className="error" id={`${prefix}-${key}-error`}>
              {errors[key]}
            </p>
          )}
        </div>
      ))}
      <p className="muted">
        An existing description cannot be cleared. Omitted fields are preserved.
      </p>
      <button type="submit" className="custodian-primary" disabled={blocked}>
        {saving ? 'Saving Model…' : value ? 'Save Model' : 'Create Model'}
      </button>
      {cancel && (
        <button type="button" onClick={cancel} disabled={blocked}>
          Cancel Model edit
        </button>
      )}
    </form>
  );
}
function AssetForm({
  value,
  models,
  blocked,
  saving,
  save,
  cancel
}: {
  value?: Asset;
  models: Model[];
  blocked: boolean;
  saving: boolean;
  save: (body: Record<string, string>) => Promise<boolean>;
  cancel?: () => void;
}) {
  const [model, setModel] = useState(''),
    [code, setCode] = useState('');
  const [serviceability, setServiceability] = useState(value?.serviceability ?? 'SERVICEABLE');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const prefix = value ? `edit-asset-${value.id}` : 'new-asset';
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (blocked) return;
    const body: Record<string, string> = {},
      invalid: Record<string, string> = {};
    if (!value) {
      if (!model) invalid.model = 'Select an Equipment Model.';
      if (!code.trim() || code.trim().length > 128)
        invalid.code = 'Asset code must contain 1–128 characters after trimming.';
      body.assetCode = code.trim();
      body.serviceability = serviceability;
    }
    if (model) body.equipmentModelId = model;
    if (value && serviceability !== value.serviceability) body.serviceability = serviceability;
    setErrors(invalid);
    if (Object.keys(invalid).length) return;
    if (!Object.keys(body).length) {
      setErrors({ model: 'No changes to save.' });
      return;
    }
    if ((await save(body)) && !value) {
      setCode('');
      setModel('');
      setServiceability('SERVICEABLE');
    }
  }
  return (
    <form
      aria-label={value ? 'Edit Asset' : 'Register Asset'}
      onSubmit={submit}
      noValidate
      aria-busy={saving}
    >
      <h4>{value ? `Edit Asset: ${value.assetCode}` : 'Register Asset'}</h4>
      {value && (
        <p>
          Immutable Asset code: <strong>{value.assetCode}</strong>. Current Model: {value.modelName}{' '}
          ({value.category}).
        </p>
      )}
      <label htmlFor={`${prefix}-model`}>Equipment Model</label>
      <select
        id={`${prefix}-model`}
        autoFocus={!!value}
        value={model}
        onChange={(e) => setModel(e.target.value)}
        disabled={blocked}
        aria-invalid={!!errors.model}
        aria-describedby={errors.model ? `${prefix}-model-error` : undefined}
      >
        <option value="">{value ? 'Keep current Model' : 'Select Model'}</option>
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} ({m.category})
          </option>
        ))}
      </select>
      {errors.model && (
        <p className="error" id={`${prefix}-model-error`}>
          {errors.model}
        </p>
      )}
      {!value && (
        <>
          <label htmlFor={`${prefix}-code`}>Asset code</label>
          <input
            id={`${prefix}-code`}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={blocked}
            aria-invalid={!!errors.code}
            aria-describedby={errors.code ? `${prefix}-code-error` : undefined}
          />
          {errors.code && (
            <p className="error" id={`${prefix}-code-error`}>
              {errors.code}
            </p>
          )}
        </>
      )}
      <label htmlFor={`${prefix}-state`}>Serviceability</label>
      <select
        id={`${prefix}-state`}
        value={serviceability}
        onChange={(e) => setServiceability(e.target.value as Asset['serviceability'])}
        disabled={blocked}
      >
        {states.map((state) => (
          <option key={state}>{state}</option>
        ))}
      </select>
      <button type="submit" className="custodian-primary" disabled={blocked}>
        {saving
          ? value
            ? 'Saving Asset…'
            : 'Registering…'
          : value
            ? 'Save Asset'
            : 'Register Asset'}
      </button>
      {cancel && (
        <button type="button" onClick={cancel} disabled={blocked}>
          Cancel Asset edit
        </button>
      )}
    </form>
  );
}
export function InventoryAdministration({
  active,
  onChanged,
  visible = true,
  page,
  onNavigate
}: {
  active: boolean;
  visible?: boolean;
  onChanged?: () => void;
  page?: InventoryPage;
  onNavigate?: (page: InventoryPage) => void;
}) {
  const { session, retry } = useAuth();
  const [models, setModels] = useState<Model[]>([]),
    [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false),
    [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(''),
    [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [editModel, setEditModel] = useState<Model | undefined>(),
    [editAsset, setEditAsset] = useState<Asset | undefined>();
  // Keep each visited edit form mounted with its original PATCH baseline and local input.
  const [modelDrafts, setModelDrafts] = useState<Record<string, Model>>({});
  const [assetDrafts, setAssetDrafts] = useState<Record<string, Asset>>({});
  const navigationGeneration = useRef(0);
  useLayoutEffect(() => {
    navigationGeneration.current++;
  }, [active, visible, page?.kind, page && 'id' in page ? page.id : undefined]);
  const [retire, setRetire] = useState<{
    asset: Asset;
    body: Record<string, string>;
  } | null>(null);
  const generation = useRef(0),
    inFlight = useRef(false),
    alert = useRef<HTMLParagraphElement>(null);
  const retireTrigger = useRef<HTMLElement | null>(null),
    restoreRetireFocus = useRef(false),
    status = useRef<HTMLParagraphElement>(null);
  async function load(reconcile = false) {
    const version = ++generation.current;
    setLoading(true);
    setLoaded(false);
    try {
      const [m, a] = await Promise.all([
        request<{ items: Model[] }>('/equipment-models'),
        request<{ items: Asset[] }>('/assets')
      ]);
      if (version !== generation.current) return false;
      setModels(m.items);
      setAssets(a.items);
      setLoaded(true);
      setError('');
      if (reconcile) {
        setUncertain(false);
        setRetire(null);
        setEditModel(undefined);
        setEditAsset(undefined);
      }
      return true;
    } catch (e) {
      if (version !== generation.current) return false;
      if (e instanceof ApiError && e.status === 401) retry();
      setError(
        (e instanceof Error ? e.message : 'Unable to read inventory.') +
          ' Refresh Inventory to retry.'
      );
      return false;
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }
  useEffect(() => {
    if (active && visible && !inFlight.current) void load();
    return () => {
      generation.current++;
    };
  }, [active, visible]);
  useEffect(() => {
    if (!inFlight.current) setRetire(null);
  }, [visible, page?.kind, page && 'id' in page ? page.id : undefined]);
  useEffect(() => {
    if (!retire && restoreRetireFocus.current) {
      restoreRetireFocus.current = false;
      const trigger = retireTrigger.current;
      if (visible && trigger?.isConnected && !trigger.closest('[hidden]')) trigger.focus();
    }
  }, [retire, visible]);
  function cancelRetirement() {
    if (inFlight.current) return;
    restoreRetireFocus.current = true;
    setRetire(null);
  }
  useEffect(() => {
    if (visible && error) alert.current?.focus();
  }, [error]);
  useEffect(() => {
    if (visible && notice) status.current?.focus();
  }, [notice]);
  async function mutate(
    path: string,
    body: Record<string, string>,
    key: string,
    method: 'POST' | 'PATCH' = 'POST'
  ) {
    if (inFlight.current || uncertain) return false;
    // A completion may update data after departure, but must not take over navigation.
    const submittedNavigation = navigationGeneration.current;
    inFlight.current = true;
    generation.current++;
    setPending(key);
    setError('');
    setNotice('');
    try {
      await request(path, {
        body,
        csrf: session?.csrfToken,
        ...(method === 'PATCH' ? { method } : {})
      });
      setNotice('Inventory saved.');
      setRetire(null);
      setEditModel(undefined);
      setEditAsset(undefined);
      const savedId = path.split('/').pop()!;
      if (key === 'edit-model') setModelDrafts(previous => { const next = { ...previous }; delete next[savedId]; return next; });
      if (key === 'edit-asset' || key === 'retire') setAssetDrafts(previous => { const next = { ...previous }; delete next[savedId]; return next; });
      onChanged?.();
      const fresh = await load();
      if (!fresh)
        setNotice(
          'Inventory saved. Refresh failed; use Refresh Inventory to load the saved state.'
        );
      if (page && submittedNavigation === navigationGeneration.current) onNavigate?.({ kind: key.includes('model') ? 'models' : 'assets' });
      return true;
    } catch (e) {
      setRetire(null);
      if (e instanceof ApiError && e.status === 401) retry();
      const unknown =
        !(e instanceof ApiError) ||
        e.status === 0 ||
        e.status >= 500 ||
        (e.status >= 200 && e.status < 300);
      if (unknown) setUncertain(true);
      setError(
        (e instanceof Error ? e.message : 'Unable to save inventory.') +
          (unknown
            ? ' The outcome is uncertain. Refresh Inventory and review saved records before trying again.'
            : ' Review the fields or refresh Inventory.')
      );
      return false;
    } finally {
      inFlight.current = false;
      setPending('');
      setLoading(false);
    }
  }
  const blocked = !!pending || uncertain || loading;
  const pageModel = page?.kind === 'model-edit' ? models.find(item => item.id === page.id) : undefined;
  const pageAsset = page?.kind === 'asset-edit' ? assets.find(item => item.id === page.id) : undefined;
  const selectedModel = page ? pageModel : editModel;
  const selectedAsset = page ? pageAsset : editAsset;
  useEffect(() => {
    if (selectedModel) setModelDrafts(previous => previous[selectedModel.id] ? previous : { ...previous, [selectedModel.id]: selectedModel });
  }, [selectedModel]);
  useEffect(() => {
    if (selectedAsset) setAssetDrafts(previous => previous[selectedAsset.id] ? previous : { ...previous, [selectedAsset.id]: selectedAsset });
  }, [selectedAsset]);
  return (
    <section className="inventory-administration" aria-labelledby="inventory-heading">
      <h3 id="inventory-heading" tabIndex={-1}>
        Inventory Administration
      </h3>
      {page && (
        <nav className="inventory-section-nav" aria-label="Inventory sections">
          <button
            type="button"
            className="custodian-button"
            aria-current={page.kind.startsWith('asset') ? 'true' : undefined}
            onClick={() => onNavigate?.({ kind: 'assets' })}
          >
            Physical Assets
          </button>
          <button
            type="button"
            className="custodian-button"
            aria-current={page.kind.startsWith('model') ? 'true' : undefined}
            onClick={() => onNavigate?.({ kind: 'models' })}
          >
            Equipment Models
          </button>
        </nav>
      )}
      <p>
        Models describe equipment types. Each Asset is one tagged physical unit. Availability is
        calculated from serviceability and active Loans.
      </p>
      <button
        type="button"
        className="secondary-button"
        disabled={!!pending || loading}
        onClick={() => void load(true)}
      >
        Refresh Inventory
      </button>
      {loading && <p role="status">Loading Inventory…</p>}
      {error && (
        <p role="alert" ref={alert} tabIndex={-1} className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" ref={status} tabIndex={-1}>
          {notice}
        </p>
      )}
      <div className="inventory-forms">
        <div hidden={!!page && page.kind !== 'model-new'}>
        <ModelForm
          blocked={blocked}
          saving={pending === 'create-model'}
          save={(body) => mutate('/equipment-models', body, 'create-model')}
          cancel={page ? () => onNavigate?.({ kind: 'models' }) : undefined}
        />
        </div>
        <div hidden={!!page && page.kind !== 'asset-new'}>
        <AssetForm
          models={models}
          blocked={blocked || !loaded}
          saving={pending === 'create-asset'}
          save={(body) => mutate('/assets', body, 'create-asset')}
          cancel={page ? () => onNavigate?.({ kind: 'assets' }) : undefined}
        />
        </div>
      </div>
      {Object.values(modelDrafts).map(draftModel => (
        <div key={draftModel.id} hidden={selectedModel?.id !== draftModel.id}>
        <ModelForm
          key={draftModel.id}
          value={draftModel}
          blocked={blocked}
          saving={pending === 'edit-model'}
          cancel={() => { setModelDrafts(previous => { const next = { ...previous }; delete next[draftModel.id]; return next; }); if (page) onNavigate?.({ kind: 'models' }); else setEditModel(undefined); }}
          save={(body) => mutate(`/equipment-models/${draftModel.id}`, body, 'edit-model', 'PATCH')}
        />
        </div>
      ))}
      {Object.values(assetDrafts).map(draftAsset => (
        <div key={draftAsset.id} hidden={selectedAsset?.id !== draftAsset.id}>
        <AssetForm
          key={draftAsset.id}
          value={draftAsset}
          models={models}
          blocked={blocked || !loaded}
          saving={pending === 'edit-asset'}
          cancel={() => { setAssetDrafts(previous => { const next = { ...previous }; delete next[draftAsset.id]; return next; }); if (page) onNavigate?.({ kind: 'assets' }); else setEditAsset(undefined); }}
          save={(body) => {
            if (body.serviceability === 'RETIRED') {
              retireTrigger.current = document.activeElement as HTMLElement;
              setRetire({ asset: draftAsset, body });
              return Promise.resolve(false);
            }
            return mutate(`/assets/${draftAsset.id}`, body, 'edit-asset', 'PATCH');
          }}
        />
        </div>
      ))}
      {page && loaded && ((page.kind === 'asset-edit' && !pageAsset) || (page.kind === 'model-edit' && !pageModel)) && <p role="alert">Record not found. Refresh Inventory to retry.</p>}
      <div hidden={!!page && page.kind !== 'models'}>
      <h4>Equipment Models</h4>
      {page && <button type="button" className="custodian-primary" onClick={() => onNavigate?.({ kind: 'model-new' })}>Add Model</button>}
      {loaded && !models.length && <p>No Models yet.</p>}
      <ul className="inventory-list">
        {models.map((m) => (
          <li key={m.id}>
            <strong>{m.name}</strong>
            <p>{m.category}</p>
            {m.description && <p>{m.description}</p>}
            <button
              type="button"
              className="custodian-button"
              disabled={blocked}
              onClick={() => {
                if (page) { onNavigate?.({ kind: 'model-edit', id: m.id }); return; }
                setEditModel(m);
                setEditAsset(undefined);
              }}
            >
              Edit Model {m.name}
            </button>
          </li>
        ))}
      </ul>
      </div>
      <div hidden={!!page && page.kind !== 'assets'}>
      <h4>Tagged Assets</h4>
      {page && <button type="button" className="custodian-primary" onClick={() => onNavigate?.({ kind: 'asset-new' })}>Add Asset</button>}
      {loaded && !assets.length && <p>No Assets yet.</p>}
      <ul className="inventory-list">
        {assets.map((a) => (
          <li key={a.id}>
            <strong>{a.assetCode}</strong>
            <p>
              {a.modelName} ({a.category})
            </p>
            <p>{a.serviceability}</p>
            <p>{a.available ? 'Available' : 'Unavailable'}</p>
            <button
              type="button"
              className="custodian-button"
              disabled={blocked}
              onClick={() => {
                if (page) { onNavigate?.({ kind: 'asset-edit', id: a.id }); return; }
                setEditAsset(a);
                setEditModel(undefined);
              }}
            >
              Edit Asset {a.assetCode}
            </button>
            <button
              type="button"
              className="custodian-button inventory-danger"
              disabled={blocked || a.serviceability === 'RETIRED'}
              onClick={(e) => {
                retireTrigger.current = e.currentTarget;
                setRetire({ asset: a, body: { serviceability: 'RETIRED' } });
              }}
            >
              Retire {a.assetCode}
            </button>
          </li>
        ))}
      </ul>
      </div>
      {retire && (
        <CheckoutDialog
          visible={active && visible}
          busy={!!pending}
          label={`Retire ${retire.asset.assetCode}?`}
          onCancel={cancelRetirement}
        >
          <p>
            Retire {retire.asset.assetCode} ({retire.asset.modelName})? This makes the Asset
            unavailable for future borrowing. An active Loan prevents retirement. Historical
            records will be retained.
          </p>
          <button
            type="button"
            className="custodian-button"
            data-safe-action
            disabled={!!pending}
            onClick={cancelRetirement}
          >
            Keep Asset
          </button>
          <button
            type="button"
            className="custodian-button inventory-danger inventory-danger-confirm"
            disabled={blocked}
            onClick={() =>
              void mutate(`/assets/${retire.asset.id}`, retire.body, 'retire', 'PATCH')
            }
          >
            {pending === 'retire' ? 'Retiring…' : 'Confirm retirement'}
          </button>
        </CheckoutDialog>
      )}
    </section>
  );
}
