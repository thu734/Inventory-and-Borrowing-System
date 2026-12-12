export type Role = 'BORROWER' | 'CUSTODIAN';
import type { InventoryPage } from '../features/inventory/InventoryAdministration';
export type Task = 'equipment' | 'my-requests' | 'my-loans' | 'requests' | 'loans' | 'inventory' | 'history' | 'reports';
export interface Route { task?: Task; path: string; id?: string; request?: boolean; inventoryPage?: InventoryPage; state: 'page' | 'login' | 'not-found'; role?: Role }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function parseRoute(hash: string): Route {
  let path = hash.replace(/^#/, '');
  if (!path || path === 'main') path = '/equipment';
  if (path.startsWith('request?')) {
    const id = new URLSearchParams(path.slice(path.indexOf('?') + 1)).get('assetId') ?? '';
    path = uuid.test(id) ? `/equipment/${id}/request` : '/invalid-link';
  } else if (/^(requests|loans)(\/|$)/.test(path)) {
    path = '/' + path.replace(/^requests/, 'my-requests').replace(/^loans/, 'my-loans');
  } else if (path === 'history') path = '/history';
  if (path === '/login') return { path, state: 'login' };
  if (path === '/inventory') path = '/inventory/assets';
  const inventory = /^\/inventory\/(assets|models)(?:\/(new|[0-9a-f-]+)(?:\/(edit))?)?$/i.exec(path);
  if (inventory) {
    const [, group, value, edit] = inventory;
    const single = group === 'assets' ? 'asset' : 'model';
    let inventoryPage: InventoryPage;
    if (!value) inventoryPage = { kind: group as 'assets' | 'models' };
    else if (value === 'new' && !edit) inventoryPage = { kind: single === 'asset' ? 'asset-new' : 'model-new' };
    else if (uuid.test(value) && edit) inventoryPage = { kind: single === 'asset' ? 'asset-edit' : 'model-edit', id: value };
    else return { path, state: 'not-found' };
    return { path, task: 'inventory', state: 'page', role: 'CUSTODIAN', inventoryPage };
  }
  const match = /^\/(equipment|my-requests|my-loans|requests|loans|inventory|history|reports)(?:\/([^/]+))?(?:\/(request))?$/.exec(path);
  if (!match) return { path, state: 'not-found' };
  const task = match[1] as Task, id = match[2];
  // Inventory's existing adapter owns its list. Dedicated form routes land in WP-06.
  const valid = task === 'inventory' ? id === 'assets' || id === 'models'
    : id ? ['equipment', 'my-requests', 'my-loans', 'requests', 'loans'].includes(task) && uuid.test(id) : !match[3];
  if (!valid || (match[3] && task !== 'equipment')) return { path, state: 'not-found' };
  const role = ['my-requests', 'my-loans'].includes(task) || match[3] ? 'BORROWER'
    : ['requests', 'loans', 'inventory', 'reports'].includes(task) ? 'CUSTODIAN' : undefined;
  return { path, task, id: task === 'inventory' ? undefined : id, request: !!match[3], state: 'page', role };
}
export const taskNames: Record<Task, string> = { equipment: 'Equipment', 'my-requests': 'My Requests', 'my-loans': 'My Loans', requests: 'Requests', loans: 'Loans', inventory: 'Inventory', history: 'History', reports: 'Reports' };
export const roleTasks: Record<Role, Task[]> = { BORROWER: ['equipment', 'my-requests', 'my-loans', 'history'], CUSTODIAN: ['equipment', 'requests', 'loans', 'inventory', 'history', 'reports'] };
