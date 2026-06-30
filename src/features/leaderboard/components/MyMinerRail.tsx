import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ShieldCheck, Lock } from 'lucide-react';
import { Delta } from '@/components/ui/Delta';
import { BaselineLossTrend } from './BaselineLossTrend';
import { fmtInt, fmtNum } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { DerivedRow } from '../utils/deriveRow';
import type { LeaderboardMeta, RoundInfo } from '@/api/types/leaderboard';

/**
 * Right rail summarising the operator's own miner (the row whose hotkey matches
 * the signed-in operator). Locked behind sign-in: until then the box shows a key
 * prompt. Every value is the SAME derived data the table uses — no mocks.
 */
export function MyMinerRail({
  row,
  meta,
  round,
  authed,
  totalMiners,
}: {
  row: DerivedRow | undefined;
  meta: LeaderboardMeta;
  round: RoundInfo;
  authed: boolean;
  totalMiners: number;
}) {
  const navigate = useNavigate();
  const staleCount = meta.validator_health.filter(
    (v) => v.validator_status !== 'live' && v.validator_status !== 'unconfigured',
  ).length;

  const acceptance =
    row && row.validatorTotal > 0 ? (row.scoredByCount / row.validatorTotal) * 100 : 0;

  return (
    <aside className="w-[360px] shrink-0 space-y-4 border-l border-slate-800 bg-[#080d16] p-5">
      {/* MY MINER */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold">MY MINER</h3>
          {authed && (
            <button
              type="button"
              onClick={() => navigate('/miner')}
              className="text-sm text-blue-400 hover:underline"
            >
              View Details →
            </button>
          )}
        </div>

        {!authed ? (
          <LockedBox onSignIn={() => navigate('/miner')} />
        ) : row ? (
          <>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase text-slate-500">UID</p>
                <p className="num text-3xl font-semibold text-blue-400">{row.uid}</p>
              </div>
              <span
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold',
                  row.immunity
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'bg-emerald-500/15 text-emerald-400',
                )}
              >
                {row.immunity ? 'Immune' : 'Online'}
              </span>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-5">
              <div>
                <p className="text-xs uppercase text-slate-500">Rank</p>
                <p className="num mt-1 text-xl font-semibold">
                  {row.rank} / {fmtInt(totalMiners)}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase text-slate-500">Score</p>
                <p className="num mt-1 text-xl font-semibold">
                  {fmtNum(row.score, 3)}
                  <span className="ml-2 text-sm">
                    <Delta value={row.deltaLoss} digits={4} />
                  </span>
                </p>
              </div>
            </div>

            {row.raw.loss_trend.length > 1 && (
              <div className="mt-5">
                <p className="mb-2 text-xs text-slate-500">Loss trend (in-cycle)</p>
                <div className="h-16 rounded-xl bg-blue-500/10 p-3">
                  <Sparkline values={row.raw.loss_trend} />
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-500">
            Your hotkey isn&apos;t a registered miner in the current snapshot.
          </p>
        )}
      </div>

      {/* BASELINE LOSS TREND — network-wide reference loss over recent rounds */}
      <BaselineLossTrend round={round} />

      {/* VALIDATOR ACCEPTANCE */}
      {row && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <h3 className="font-semibold">VALIDATOR ACCEPTANCE</h3>
          <div className="mt-4 flex items-end gap-3">
            <p className="num text-3xl font-bold">{Math.round(acceptance)}%</p>
            <p className="num pb-1 text-emerald-400">
              {row.scoredByCount} / {row.validatorTotal}
            </p>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${acceptance}%` }}
            />
          </div>
          <div className="mt-5 space-y-3 text-sm">
            <Line label="Assigned validators" value={String(row.assignedCount)} />
            <Line
              label="Committed this cycle"
              value={row.committedThisCycle ? 'yes' : 'no'}
            />
          </div>
        </div>
      )}

      {/* ALERTS — derived from live snapshot meta */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="font-semibold">ALERTS</h3>
        <div className="mt-5 space-y-3">
          {meta.stale && (
            <Alert
              tone="warn"
              text={
                staleCount > 0
                  ? `${staleCount} validator${staleCount > 1 ? 's' : ''} reporting stale data`
                  : `Snapshot stale: ${meta.stale_reason ?? 'missing shards'}`
              }
            />
          )}
          {row?.immunity && (
            <Alert tone="info" text={`UID ${row.uid} is in its registration immunity period`} />
          )}
          {!meta.stale && !row?.immunity && (
            <Alert tone="ok" text="No active alerts — snapshot is fresh." />
          )}
        </div>
      </div>
    </aside>
  );
}

/** Sign-in gate for the MY MINER box — shown until the operator authenticates. */
function LockedBox({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-3 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 text-slate-400">
        <Lock size={22} />
      </div>
      <p className="text-sm text-slate-400">
        Sign in with your operator hotkey to unlock your miner.
      </p>
      <button
        type="button"
        onClick={onSignIn}
        className="rounded-lg border border-blue-400/40 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-400 transition hover:bg-blue-500/20"
      >
        Sign in
      </button>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="num">{value}</span>
    </div>
  );
}

function Alert({ tone, text }: { tone: 'warn' | 'info' | 'ok'; text: string }) {
  const map = {
    warn: { Icon: AlertTriangle, cls: 'text-amber-400', bg: 'bg-amber-500/10' },
    info: { Icon: ShieldCheck, cls: 'text-blue-400', bg: 'bg-blue-500/10' },
    ok: { Icon: CheckCircle2, cls: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  }[tone];
  return (
    <div className={cn('flex items-center gap-3 rounded-xl p-3 text-sm', map.bg)}>
      <map.Icon size={18} className={map.cls} />
      <span className={tone === 'ok' ? 'text-slate-300' : map.cls}>{text}</span>
    </div>
  );
}

/** Tiny bar sparkline from the miner's real in-cycle loss_trend (lower = better). */
function Sparkline({ values }: { values: number[] }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return (
    <div className="flex h-full items-end gap-1">
      {values.map((v, i) => {
        // invert: lower loss → taller bar (improvement reads up)
        const h = 15 + ((max - v) / span) * 85;
        return (
          <span
            key={i}
            className="min-w-[3px] flex-1 rounded-full bg-blue-400"
            style={{ height: `${h}%` }}
          />
        );
      })}
    </div>
  );
}
