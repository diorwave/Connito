import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Neutral "nothing here" placeholder. */
export function EmptyState({
  title,
  hint,
  className,
}: {
  title: string;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-border px-4 py-8 text-center',
        className,
      )}
    >
      <p className="text-sm text-fg-muted">{title}</p>
      {hint && <p className="text-2xs text-fg-faint">{hint}</p>}
    </div>
  );
}
