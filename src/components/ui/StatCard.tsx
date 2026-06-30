import { type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Metric card: small label, large value, optional sub-line and icon badge. */
export function StatCard({
  label,
  value,
  sub,
  tone = 'default',
  className,
  mono = true,
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: 'default' | 'up' | 'down' | 'warn' | 'accent';
  className?: string;
  mono?: boolean;
  icon?: LucideIcon;
}) {
  const valueTone =
    tone === 'up'
      ? 'text-emerald-400'
      : tone === 'down'
        ? 'text-red-400'
        : tone === 'warn'
          ? 'text-amber-400'
          : tone === 'accent'
            ? 'text-blue-400'
            : 'text-white';
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-800 bg-slate-900/60 p-4 shadow-[0_0_40px_rgba(15,23,42,0.35)]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className={cn('mt-2 truncate text-2xl font-semibold leading-tight', mono && 'num', valueTone)}>
            {value}
          </p>
          {sub !== undefined && <p className="mt-1 truncate text-xs text-slate-500">{sub}</p>}
        </div>
        {Icon && (
          <div className="shrink-0 rounded-xl bg-blue-500/10 p-2 text-blue-400">
            <Icon size={18} />
          </div>
        )}
      </div>
    </div>
  );
}
