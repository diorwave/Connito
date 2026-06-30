import { useNavigate } from 'react-router-dom';
import { fmtNum, fmtLoss } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { DerivedRow } from '../utils/deriveRow';

const PLACE = [
  {
    medal: '👑',
    label: '1st',
    border: 'border-amber-400/50 bg-amber-400/[0.045]',
    glow: true,
    pill: 'border-amber-400/40 bg-amber-400/10 text-amber-400',
    accent: 'text-amber-400',
    accentDim: 'text-amber-400/70',
  },
  {
    medal: '🥈',
    label: '2nd',
    border: 'border-blue-500/25',
    glow: false,
    pill: 'border-slate-400/40 bg-slate-400/10 text-slate-200',
    accent: 'text-slate-200',
    accentDim: 'text-slate-400',
  },
  {
    medal: '🥉',
    label: '3rd',
    border: 'border-orange-400/30',
    glow: false,
    pill: 'border-orange-400/40 bg-orange-400/10 text-orange-300',
    accent: 'text-orange-300',
    accentDim: 'text-orange-300/70',
  },
] as const;

/** Top-3 miners by chain weight — UID + chain weight headline, val_loss, and HF model link. */
export function LeaderboardPodium({ rows }: { rows: DerivedRow[] }) {
  const navigate = useNavigate();
  const top = [...rows].sort((a, b) => a.rank - b.rank).slice(0, 3);
  if (top.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {top.map((row, i) => {
        const p = PLACE[i] ?? PLACE[2];
        const open = () => navigate(`/miner/${row.uid}`);
        const hfHref = row.hfRepo
          ? `https://huggingface.co/${row.hfRepo}${row.hfRevision ? `/tree/${row.hfRevision}` : ''}`
          : null;
        return (
          <div
            key={row.uid}
            role="button"
            tabIndex={0}
            onClick={open}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                open();
              }
            }}
            className={cn(
              'group relative cursor-pointer overflow-hidden rounded-2xl border bg-slate-900/70 p-6 text-left transition hover:bg-slate-900',
              p.border,
            )}
          >
            {p.glow && (
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.14),transparent_55%)]" />
            )}

            {/* Place pill + metric label */}
            <div className="relative flex items-center justify-between">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold uppercase',
                  p.pill,
                )}
              >
                <span className="leading-none">{p.medal}</span>
                {p.label}
              </span>
              <span className="text-xs uppercase tracking-wide text-slate-500">Incentive</span>
            </div>

            {/* UID (left) + chain weight (right) */}
            <div className="relative mt-6 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className={cn('text-sm uppercase tracking-wide', p.accentDim)}>UID</p>
                <p className="num text-6xl font-bold leading-none text-white group-hover:underline">
                  {row.uid}
                </p>
              </div>
              <p className={cn('num text-5xl font-bold leading-none', p.accent)}>
                {fmtNum(row.chainWeight, 3)}
              </p>
            </div>

            {/* val_loss + model repo (clickable Hugging Face link) */}
            <div className="relative mt-6 border-t border-white/5 pt-4">
              <p className="num text-sm text-slate-500">
                val_loss <span className="font-semibold text-white">{fmtLoss(row.valLoss)}</span>
              </p>
              {hfHref ? (
                <a
                  href={hfHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title={`${row.hfRepo}${row.hfRevision ? `@${row.hfRevision}` : ''} — open on Hugging Face`}
                  className={cn('num mt-3 block truncate text-sm hover:underline', p.accent)}
                >
                  {row.hfRepo}
                </a>
              ) : (
                <p className="num mt-3 truncate text-sm text-slate-500">—</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
