import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useLeaderboard, useStatusCodes } from '@/features/leaderboard/api';
import { deriveRows, countActiveValidators, validatorsFromHealth } from '@/features/leaderboard/utils/deriveRow';
import { MinerCycleMetrics } from '@/features/cycles/components/MinerCycleMetrics';
import { useAuth } from '@/features/auth/context';
import { LoginView } from '@/features/auth/LoginView';
import { useMinerHistory } from './api';
import { toChartSeries } from './utils/history';
import { MinerHeader } from './components/MinerHeader';
import { MinerStatCards } from './components/MinerStatCards';
import { IndicatorRankings } from '@/features/compare/components/IndicatorRankings';
import { ValidatorAttribution } from './components/ValidatorAttribution';
import { MinerTrendChart } from './components/MinerTrendChart';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { truncateMiddle } from '@/lib/format';
import { fmtInt } from '@/lib/format';
import { fmtDuration } from '@/lib/time';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

/** The subset of history metrics this page charts. */
type ChartedMetric = 'val_loss' | 'score_avg' | 'score_latest' | 'rank';

const TREND_PANELS: { key: ChartedMetric; title: string; digits: number; reverseY?: boolean }[] = [
  { key: 'val_loss', title: 'Validation loss', digits: 4 },
  { key: 'score_avg', title: 'Score (avg)', digits: 3 },
  { key: 'score_latest', title: 'Score (latest)', digits: 3 },
  { key: 'rank', title: 'Rank', digits: 0, reverseY: true },
];

export function MinerPage() {
  const params = useParams<{ uid: string }>();
  // No :uid in the path ⇒ "My Miner" mode: resolve the operator's own miner from
  // their logged-in hotkey. A specific /miner/:uid stays public (leaderboard links).
  const explicitUid = params.uid;
  const isMyMiner = explicitUid == null;
  const { status, session } = useAuth();

  const lb = useLeaderboard();
  const { data: codes } = useStatusCodes();

  // All derived rows — needed to resolve "my" miner by hotkey.
  const rows = useMemo(() => {
    if (!lb.data) return null;
    const validatorTotal =
      countActiveValidators(lb.data.meta.validator_health) || lb.data.data.subnet.validator_count;
    return deriveRows(lb.data.data.leaderboard, lb.data.data.round.baseline_loss, validatorTotal);
  }, [lb.data]);

  const derived = useMemo(() => {
    if (!rows) return null;
    if (isMyMiner) {
      return session ? (rows.find((r) => r.raw.hotkey === session.hotkey) ?? null) : null;
    }
    return rows.find((r) => r.uid === Number(explicitUid)) ?? null;
  }, [rows, isMyMiner, session, explicitUid]);

  const validators = useMemo(
    () => (lb.data ? validatorsFromHealth(lb.data.meta.validator_health) : []),
    [lb.data],
  );

  const uid = isMyMiner ? (derived ? String(derived.uid) : '') : (explicitUid ?? '');
  useDocumentTitle(isMyMiner ? 'My Miner · Connito SN102' : `Miner ${uid} · Connito SN102`);

  const history = useMinerHistory(uid);

  const nameBySlot = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of lb.data?.meta.validator_health ?? []) {
      m.set(String(v.validator_slot), v.validator_name);
    }
    return m;
  }, [lb.data]);

  const chartByMetric = useMemo((): Record<
    ChartedMetric,
    ReturnType<typeof toChartSeries>
  > | null => {
    if (!history.data) return null;
    const series = history.data.data.series;
    return {
      val_loss: toChartSeries(series.val_loss),
      score_avg: toChartSeries(series.score_avg),
      score_latest: toChartSeries(series.score_latest),
      rank: toChartSeries(series.rank),
    };
  }, [history.data]);

  // My Miner is private: the backend hotkey identifies which miner is "yours".
  if (isMyMiner) {
    if (status === 'loading') {
      return (
        <div className="px-7 py-5">
          <Skeleton className="mx-auto h-64 max-w-xl rounded-2xl" />
        </div>
      );
    }
    if (status !== 'authenticated') {
      return <LoginView />;
    }
  }

  // Logged in, snapshot loaded, but no miner is registered to this hotkey.
  const myMinerUnmatched = isMyMiner && !!lb.data && !derived;

  return (
    <div className="space-y-5 px-7 py-5">
      <MinerHeader uid={uid || '—'} row={derived?.raw ?? null} />

      {myMinerUnmatched ? (
        <EmptyState
          title="No miner found for your hotkey"
          hint={`The current snapshot has no miner registered to ${
            session ? truncateMiddle(session.hotkey, 8, 6) : 'your hotkey'
          }. Use the UID box above to view any miner, or check back once your miner has committed.`}
        />
      ) : (
        <>
          {/* Current snapshot from the leaderboard */}
          {lb.isError ? (
            <ErrorState
              error={lb.error}
              onRetry={() => lb.refetch()}
              title="Failed to load snapshot"
            />
          ) : lb.isLoading || !lb.data ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          ) : derived ? (
            <MinerStatCards derived={derived} codes={codes} />
          ) : (
            <EmptyState
              title={`Miner ${uid} is not in the current snapshot`}
              hint="It may not have committed this round. Historical trends below (if any) still load."
            />
          )}

          {derived && rows && (
            <Panel title="Rankings by indicator">
              <IndicatorRankings row={derived} rows={rows} />
            </Panel>
          )}

          {uid && (
            <Panel title="Per-cycle metrics (archived)" bodyClassName="p-0">
              <MinerCycleMetrics uid={uid} validators={validators} />
            </Panel>
          )}

          {derived && lb.data && (
            <Panel title="Validator attribution">
              <ValidatorAttribution
                row={derived.raw}
                validatorHealth={lb.data.meta.validator_health}
                codes={codes}
              />
            </Panel>
          )}

          {/* Trends */}
          <Panel
            title="Trends"
            actions={
              history.data ? (
                <div className="flex items-center gap-2">
                  <span className="num text-2xs text-fg-faint">
                    {fmtInt(history.data.meta.points_per_series)} pts ·{' '}
                    {history.data.meta.cycle_length_seconds
                      ? `${fmtDuration(history.data.meta.cycle_length_seconds)}/cycle`
                      : 'per cycle'}
                  </span>
                  {history.data.meta.partial_history && <Badge tone="warn">partial history</Badge>}
                  {history.data.meta.stale && <Badge tone="warn">stale</Badge>}
                </div>
              ) : null
            }
          >
            {history.isError ? (
              <ErrorState
                error={history.error}
                onRetry={() => history.refetch()}
                title="Failed to load history"
              />
            ) : history.isLoading || !history.data || !chartByMetric ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-56 rounded-2xl" />
                ))}
              </div>
            ) : (
              <>
                <div className="grid gap-4 lg:grid-cols-2">
                  {TREND_PANELS.map((p) => (
                    <div key={p.key} className="rounded border border-border bg-bg-inset/40 p-2">
                      <div className="mb-1 px-1 text-2xs uppercase tracking-wide text-fg-muted">
                        {p.title}
                      </div>
                      <MinerTrendChart
                        title={p.title}
                        series={chartByMetric[p.key]}
                        nameBySlot={nameBySlot}
                        digits={p.digits}
                        reverseY={p.reverseY}
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-2xs text-fg-faint">
                  History depth is bounded by the API ({fmtInt(history.data.meta.points_per_series)}{' '}
                  points, one per ~
                  {history.data.meta.cycle_length_seconds
                    ? fmtDuration(history.data.meta.cycle_length_seconds)
                    : 'cycle'}
                  ). Faint lines are individual validators; the bright line is their mean. Gaps are
                  cycles with no reported value — not interpolated.
                </p>
              </>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
