export type Role = 'BORROWER' | 'CUSTODIAN';
export type Task = 'equipment' | 'my-requests' | 'my-loans' | 'requests' | 'loans' | 'inventory' | 'history' | 'reports';
export interface Route { task?: Task; path: string; id?: string; request?: boolean; state: 'page' | 'login' | 'not-found'; role?: Role }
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
  const match = /^\/(equipment|my-requests|my-loans|requests|loans|inventory|history|reports)(?:\/([^/]+))?(?:\/(request))?$/.exec(path);
  if (!match) return { path, state: 'not-found' };
  const task = match[1] as Task, id = match[2];
  // Inventory's existing adapter owns its list. Dedicated form routes land in WP-06.
  const valid = task === 'inventory' ? id === 'assets' || id === 'models'
    : id ? ['equipment', 'my-requests', 'my-loans', 'requests'].includes(task) && uuid.test(id) : !match[3];
  if (!valid || (match[3] && task !== 'equipment')) return { path, state: 'not-found' };
  const role = ['my-requests', 'my-loans'].includes(task) || match[3] ? 'BORROWER'
    : ['requests', 'loans', 'inventory', 'reports'].includes(task) ? 'CUSTODIAN' : undefined;
  return { path, task, id: task === 'inventory' ? undefined : id, request: !!match[3], state: 'page', role };
}
export const taskNames: Record<Task, string> = { equipment: 'Equipment', 'my-requests': 'My Requests', 'my-loans': 'My Loans', requests: 'Requests', loans: 'Loans', inventory: 'Inventory', history: 'History', reports: 'Reports' };
export const roleTasks: Record<Role, Task[]> = { BORROWER: ['equipment', 'my-requests', 'my-loans', 'history'], CUSTODIAN: ['equipment', 'requests', 'loans', 'inventory', 'history'] };
