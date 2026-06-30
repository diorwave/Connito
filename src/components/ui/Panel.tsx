import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A bordered content panel with an optional header row. */
export function Panel({
  title,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-slate-800 bg-slate-900/60', className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-2 border-b border-slate-800 px-5 py-4">
          {title && (
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-300">{title}</h2>
          )}
          {actions}
        </header>
      )}
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </section>
  );
}
