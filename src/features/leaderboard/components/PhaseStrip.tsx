import { Activity, Server, ShieldCheck, Trophy, Cpu } from 'lucide-react';
import { StatCard } from '@/components/ui/StatCard';
import { PhaseCountdown } from './PhaseCountdown';
import { useNetworkHealth } from '@/features/network/api';
import { fmtInt, fmtLoss, fmtNum } from '@/lib/format';
import { fmtDuration, blocksToSeconds } from '@/lib/time';
import type { LeaderboardData, LeaderboardMeta } from '@/api/types/leaderboard';

/** Top strip: subnet phase, head block, round + network-health summary. */
export function PhaseStrip({ data, meta }: { data: LeaderboardData; meta: LeaderboardMeta }) {
  const { phase, round, subnet } = data;
  const health = useNetworkHealth();

  const elapsed = phase.head_block - phase.started_at_block;
  const span = phase.ends_at_block - phase.started_at_block;
  const progress = span > 0 ? Math.min(1, Math.max(0, elapsed / span)) : 0;
  const nextPhase = phase.upcoming[0];

  const onlineValidators = meta.validator_health.filter(
    (v) => v.validator_status === 'live',
  ).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard
          icon={Activity}
          label="Phase"
          value={<span className="text-blue-400">{phase.name}</span>}
          sub={
            nextPhase
              ? `next: ${nextPhase.name} · ${fmtDuration(blocksToSeconds(phase.blocks_remaining), false)}`
              : `${fmtInt(phase.blocks_remaining)} blocks left`
          }
          mono={false}
        />
        <StatCard
          icon={Server}
          label="Head block"
          value={fmtInt(phase.head_block)}
          sub={`cycle ${fmtInt(phase.cycle_index)}`}
        />
        <StatCard
          icon={ShieldCheck}
          label="Round"
          value={`#${fmtInt(round.id)}`}
          sub={`baseline loss ${fmtLoss(round.baseline_loss)}`}
        />
        <StatCard
          icon={Trophy}
          label="Scored / round"
          value={fmtInt(round.stats.scored)}
          sub={`${fmtInt(round.stats.failed)} failed · ${fmtInt(round.stats.pending)} pending`}
          tone="accent"
        />
        <StatCard
          icon={Trophy}
          label="Validators live"
          value={`${onlineValidators}/${subnet.validator_count}`}
          sub={meta.stale ? `stale: ${meta.stale_reason ?? 'unknown'}` : 'snapshot fresh'}
          tone={meta.stale ? 'warn' : 'up'}
        />
        <StatCard
          icon={Cpu}
          label="CPU / DHT peers"
          value={health.data ? fmtNum(health.data.system_cpu_percent, 1) + '%' : '—'}
          sub={health.data ? `${fmtInt(health.data.dht_peers)} peers` : 'loading…'}
        />
      </div>

      {/* Phase progress — blocks + time left, not raw block heights. */}
      <div>
        <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
          <span className="text-blue-400">
            Phase Progress · {phase.name}
            {nextPhase ? <span className="text-slate-500"> → {nextPhase.name}</span> : null}
          </span>
          <span className="num flex items-baseline gap-2 normal-case text-slate-400">
            <PhaseCountdown blocksRemaining={phase.blocks_remaining} className="text-blue-400" />
            <span className="text-slate-600">|</span>
            <span>{fmtInt(phase.blocks_remaining)} blocks left</span>
            <span className="text-slate-600">·</span>
            <span>{Math.round(progress * 100)}%</span>
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-blue-500 shadow-[0_0_16px_rgba(59,130,246,0.8)] transition-all"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
