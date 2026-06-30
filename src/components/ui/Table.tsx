import { type ReactNode, type ThHTMLAttributes, type TdHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/**
 * Presentational, Connito-agnostic table primitives forming the design-system
 * table. Features compose these; sorting state/logic lives in the feature.
 */

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60', className)}>
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="sticky top-0 z-10 bg-slate-950/60 backdrop-blur supports-[backdrop-filter]:bg-slate-950/50">
      {children}
    </thead>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

type Align = 'left' | 'right' | 'center';
const alignClass: Record<Align, string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

export function Th({
  children,
  align = 'left',
  className,
  ...rest
}: { children: ReactNode; align?: Align } & ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        'border-b border-slate-800 px-4 py-3.5 text-2xs font-medium uppercase tracking-wide text-fg-muted',
        alignClass[align],
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

/** Sortable header button. `dir` is null when this column isn't the active sort. */
export function SortableTh({
  children,
  align = 'left',
  dir,
  onClick,
  className,
}: {
  children: ReactNode;
  align?: Align;
  dir: 'asc' | 'desc' | null;
  onClick: () => void;
  className?: string;
}) {
  const arrow = dir === 'asc' ? '▲' : dir === 'desc' ? '▼' : '';
  return (
    <Th align={align} className={cn('p-0', className)}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'flex w-full items-center gap-1 px-4 py-3.5 transition-colors hover:text-fg',
          align === 'right' && 'justify-end',
          align === 'center' && 'justify-center',
          dir && 'text-accent',
        )}
      >
        <span className="uppercase tracking-wide">{children}</span>
        <span className="w-2 text-[8px] leading-none">{arrow}</span>
      </button>
    </Th>
  );
}

export function Td({
  children,
  align = 'left',
  className,
  ...rest
}: { children: ReactNode; align?: Align } & TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={cn('px-4 py-3', alignClass[align], className)} {...rest}>
      {children}
    </td>
  );
}
