import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type BadgeTone = 'neutral' | 'accent' | 'up' | 'down' | 'warn';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'border-border-strong text-fg-muted',
  accent: 'border-accent-dim text-accent',
  up: 'border-up/40 text-up',
  down: 'border-down/40 text-down',
  warn: 'border-warn/40 text-warn',
};

/** Small outlined label chip. */
export function Badge({
  children,
  tone = 'neutral',
  className,
  mono = false,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
  mono?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-2xs uppercase tracking-wide',
        mono && 'font-mono normal-case tracking-normal',
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
