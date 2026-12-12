import { useEffect, useRef, useState } from 'react';
import { roleTasks, taskNames, type Role, type Task } from '../app/routes';
export function AppHeader({ user, active, path, busy, pending, logout }: { user?: { displayName: string; role: Role }; active?: Task; path: string; busy: boolean; pending: boolean; logout: () => void }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  return <header className="bb-header" onKeyDown={event => { if (event.key === 'Escape' && open) { setOpen(false); toggle.current?.focus(); } }}><div className="bb-header-inner">
    <a className="bb-brand" href="#/equipment" aria-label="BorrowBase Equipment"><span aria-hidden="true" className="bb-brand-mark">B</span><strong>BorrowBase</strong></a>
    {user && <><button className="bb-menu-toggle" ref={toggle} type="button" aria-expanded={open} aria-controls="bb-navigation" onClick={() => setOpen(value => !value)}>Menu</button>
      <nav id="bb-navigation" className={`bb-navigation${open ? ' bb-navigation-open' : ''}`} aria-label="Main navigation">
        {roleTasks[user.role].map(task =>
          <a key={task} href={`#/${task === 'inventory' ? 'inventory/assets' : task}`} aria-current={task === active ? 'page' : undefined} onClick={() => setOpen(false)}>{taskNames[task]}</a>)}
      </nav>
      <div className="bb-account"><span className="bb-user-name">{user.displayName}<small>{user.role === 'BORROWER' ? 'Borrower' : 'Custodian'}</small></span><button type="button" className="bb-button-secondary" onClick={logout} disabled={busy || pending}>{busy ? 'Signing out…' : 'Sign out'}</button></div>
    </>}
  </div></header>;
}
