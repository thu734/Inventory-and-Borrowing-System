import { useEffect, useRef, type ReactNode } from 'react';

export function CheckoutDialog({ children, label, onCancel, busy = false, visible = true }: { children: ReactNode; label: string; onCancel: () => void; busy?: boolean; visible?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dialog = root.current;
    if (!visible || !dialog) return;
    const changed: Element[] = [];
    let child: Element = dialog;
    while (child.parentElement) {
      for (const sibling of Array.from(child.parentElement.children)) {
        if (sibling !== child && !sibling.hasAttribute('inert')) { sibling.setAttribute('inert', ''); changed.push(sibling); }
      }
      child = child.parentElement;
    }
    const safe = dialog.querySelector<HTMLButtonElement>('[data-safe-action]');
    safe?.focus();
    const contain = (event: FocusEvent) => { if (event.target instanceof Node && !dialog.contains(event.target)) (safe && !safe.disabled ? safe : dialog).focus(); };
    const blockPointer = (event: PointerEvent) => { if (event.target instanceof Node && !dialog.contains(event.target)) { event.preventDefault(); (safe && !safe.disabled ? safe : dialog).focus(); } };
    document.addEventListener('focusin', contain);
    document.addEventListener('pointerdown', blockPointer, true);
    return () => { document.removeEventListener('focusin', contain); document.removeEventListener('pointerdown', blockPointer, true); changed.forEach(element => element.removeAttribute('inert')); };
  }, [visible]);
  useEffect(() => { if (visible && busy) root.current?.focus(); }, [busy, visible]);
  if (!visible) return null;
  return <div role="dialog" aria-modal="true" aria-label={label} aria-busy={busy} tabIndex={-1} ref={root} className="custodian-confirm-dialog" onKeyDown={event => {
    if (event.key === 'Escape') { event.preventDefault(); if (!busy) onCancel(); }
    if (event.key === 'Tab') {
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      if (!buttons.length) { event.preventDefault(); event.currentTarget.focus(); return; }
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  }}>{children}</div>;
}
