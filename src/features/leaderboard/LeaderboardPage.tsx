import { useCallback, useMemo, useState } from 'react';
import { useLeaderboard, useImmunity } from './api';
import { deriveRows, countActiveValidators, validatorsFromHealth } from './utils/deriveRow';
import { useAuth } from '@/features/auth/context';
import { usePins, usePinToggle } from '@/features/pins/api';
import { Search } from 'lucide-react';
import { PhaseStrip } from './components/PhaseStrip';
import { LeaderboardPodium } from './components/LeaderboardPodium';
import { LeaderboardTable } from './components/LeaderboardTable';
import { MyMinerRail } from './components/MyMinerRail';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Panel } from '@/components/ui/Panel';
import { fmtInt } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function LeaderboardPage() {
  useDocumentTitle('Leaderboard · Connito SN102');
  const { data, isLoading, isError, error, refetch } = useLeaderboard();
  const { data: immunityByUid } = useImmunity();
  const [filter, setFilter] = useState('');
  const [immuneOnly, setImmuneOnly] = useState(false);

  // Pins (server-side, per hotkey) — only when logged in.
  const { status, session } = useAuth();
  const authed = status === 'authenticated';
  const { data: pinnedUids } = usePins(authed);
  const pinToggle = usePinToggle();
  const onTogglePin = useCallback(
    (uid: number) => pinToggle.mutate({ uid, pin: !(pinnedUids?.has(uid) ?? false) }),
    [pinToggle, pinnedUids],
  );

  const rows = useMemo(() => {
    if (!data) return [];
    const validatorTotal =
      countActiveValidators(data.meta.validator_health) || data.data.subnet.validator_count;
    return deriveRows(
      data.data.leaderboard,
      data.data.round.baseline_loss,
      validatorTotal,
      immunityByUid,
    );
  }, [data, immunityByUid]);

  const immuneCount = useMemo(() => rows.filter((r) => r.immunity).length, [rows]);

  const filtered = useMemo(() => {
    let out = immuneOnly ? rows.filter((r) => r.immunity) : rows;
    const q = filter.trim().toLowerCase();
    if (q) {
      out = out.filter(
        (r) =>
          String(r.uid).includes(q) ||
          r.cohort.toLowerCase().includes(q) ||
          (r.hfRepo?.toLowerCase().includes(q) ?? false),
      );
    }
    return out;
  }, [rows, filter, immuneOnly]);

  // Validator columns in fixed slot order, with stable identity colors.
  const validators = useMemo(
    () => validatorsFromHealth(data?.meta.validator_health ?? []),
    [data],
  );

  // "My miner" is the row whose hotkey matches the signed-in operator (else none).
  const myRow = useMemo(
    () => (authed && session ? rows.find((r) => r.raw.hotkey === session.hotkey) : undefined),
    [rows, authed, session],
  );

  if (isError) {
    return (
      <ErrorState error={error} onRetry={() => refetch()} title="Failed to load leaderboard" />
    );
  }

  return (
    <div className="flex min-h-full">
      <section className="min-w-0 flex-1 space-y-5 px-7 py-5">
        {isLoading || !data ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : (
          <PhaseStrip data={data.data} meta={data.meta} />
        )}

        {/* {data?.meta.stale && (
          <div className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
            <AlertTriangle className="shrink-0 text-amber-400" size={18} />
            <strong className="text-amber-400">SNAPSHOT INCOMPLETE</strong>
            <span className="text-slate-300">
              Some validator columns are temporarily blank because the API is missing this
              poll&apos;s data
              {data.meta.stale_reason ? ` (${data.meta.stale_reason})` : ''}. Values reappear
              once the next poll lands.
            </span>
          </div>
        )} */}

        {isLoading || !data ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-2xl" />
            ))}
          </div>
        ) : (
          <LeaderboardPodium rows={rows} />
        )}

        <Panel
          title={
            <span className="flex items-center gap-3">
              Leaderboard
              <span className="rounded-md bg-slate-800 px-2 py-1 text-2xs font-normal text-slate-300">
                {data ? `${fmtInt(rows.length)} miners` : '—'}
              </span>
            </span>
          }
          actions={
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setImmuneOnly((v) => !v)}
                aria-pressed={immuneOnly}
                title="Show only miners in the immunity period"
                className={cn(
                  'rounded-lg border px-3 py-2 text-xs uppercase tracking-wide transition-colors',
                  immuneOnly
                    ? 'border-amber-400/60 bg-amber-400/10 text-amber-400'
                    : 'border-slate-700 text-slate-400 hover:border-amber-400/40 hover:text-amber-400',
                )}
              >
                Immune {fmtInt(immuneCount)}
              </button>
              <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/40 px-3 py-2 text-sm text-slate-400">
                <Search size={16} />
                <input
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Search UID / cohort / repo"
                  className="num w-52 bg-transparent text-slate-200 outline-none placeholder:text-slate-500"
                />
              </div>
            </div>
          }
          bodyClassName="p-0"
        >
          {isLoading || !data ? (
            <Skeleton className="m-4 h-96" />
          ) : (
            <>
              <LeaderboardTable
                rows={filtered}
                validators={validators}
                highlightUid={myRow?.uid}
                pinnedUids={pinnedUids}
                canPin={authed}
                onTogglePin={onTogglePin}
              />
              <p className="px-5 py-4 text-sm text-slate-500">
                Showing {fmtInt(filtered.length)} of {fmtInt(rows.length)} miners
              </p>
            </>
          )}
        </Panel>
      </section>

      {data && (
        <MyMinerRail
          row={myRow}
          meta={data.meta}
          round={data.data.round}
          authed={authed}
          totalMiners={rows.length}
        />
      )}
    </div>
  );
}
