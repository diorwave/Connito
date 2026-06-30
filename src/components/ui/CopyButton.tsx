import { useState, type MouseEvent } from 'react';
import { cn } from '@/lib/cn';

/** Copies a value to the clipboard and briefly shows a "copied" confirmation. */
export function CopyButton({
  value,
  label = 'copy',
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const onClick = async (e: MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // Clipboard unavailable (e.g. insecure context) — fail silently.
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded border border-border-strong px-1.5 py-0.5 text-2xs uppercase tracking-wide transition-colors',
        copied ? 'border-up/50 text-up' : 'text-fg-muted hover:border-accent-dim hover:text-accent',
        className,
      )}
    >
      {copied ? 'copied' : label}
    </button>
  );
}
