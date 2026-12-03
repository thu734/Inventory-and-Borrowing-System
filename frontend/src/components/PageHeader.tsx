import { forwardRef } from 'react';
export const PageHeader = forwardRef<HTMLHeadingElement, { title: string; subtitle?: string }>(function PageHeader({ title, subtitle }, ref) {
  return <header className="bb-page-header"><p className="bb-eyebrow">Department equipment</p><h1 ref={ref} tabIndex={-1}>{title}</h1>{subtitle && <p>{subtitle}</p>}</header>;
});
