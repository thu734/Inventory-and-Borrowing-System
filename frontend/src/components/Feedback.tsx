import type { ReactNode } from 'react';
export function Feedback({ title, children, error = false }: { title: string; children: ReactNode; error?: boolean }) {
  return <section className={`bb-feedback${error ? ' bb-feedback-error' : ''}`} role={error ? 'alert' : 'status'} aria-label={title}><strong>{title}</strong><div>{children}</div></section>;
}
