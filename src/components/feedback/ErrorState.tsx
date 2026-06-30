import { ApiError } from '@/api/client';
import { cn } from '@/lib/cn';

/** Inline error panel with an optional retry action. */
export function ErrorState({
  error,
  onRetry,
  className,
  title = 'Failed to load',
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
  title?: string;
}) {
  const detail =
    error instanceof ApiError
      ? `${error.message}`
      : error instanceof Error
        ? error.message
        : 'Unknown error';

  return (
    <div
      className={cn(
        'flex flex-col items-start gap-2 rounded-md border border-down/30 bg-down/5 px-4 py-3',
        className,
      )}
    >
      <div className="flex items-center gap-2 text-down">
        <span className="text-sm font-medium">{title}</span>
      </div>
      <p className="text-xs text-fg-muted">{detail}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-border-strong px-2 py-1 text-2xs uppercase tracking-wide text-fg-muted transition-colors hover:border-accent-dim hover:text-accent"
        >
          Retry
        </button>
      )}
    </div>
  );
}
