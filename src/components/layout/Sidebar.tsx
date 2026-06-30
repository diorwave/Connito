import { NavLink } from 'react-router-dom';
import { Trophy, User, SlidersHorizontal, ExternalLink, ShieldCheck, Lock, Cpu, Scale } from 'lucide-react';
import { cn } from '@/lib/cn';
import { SUBNET_NAME, SUBNET_NETUID } from '@/config/constants';
import { useLeaderboard } from '@/features/leaderboard/api';
import { useNetworkHealth } from '@/features/network/api';
import { useAuth } from '@/features/auth/context';
import { fmtInt, fmtNum } from '@/lib/format';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Trophy;
  end?: boolean;
  /** Requires sign-in — shows a lock badge when anonymous. */
  gated?: boolean;
}

const navItems: NavItem[] = [
  { to: '/', label: 'Leaderboard', icon: Trophy, end: true },
  { to: '/miner', label: 'My Miner', icon: User, gated: true },
  { to: '/compare', label: 'Compare', icon: Scale },
  { to: '/hardware', label: 'Hardware', icon: Cpu, gated: true },
  { to: '/control', label: 'Control', icon: SlidersHorizontal, gated: true },
];

export function Sidebar() {
  const { data } = useLeaderboard();
  const health = useNetworkHealth();
  const { status } = useAuth();
  const authed = status === 'authenticated';
  const headBlock = data?.data.phase.head_block;

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-800 bg-[#080d16]/95 p-5">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
          <ShieldCheck />
        </div>
        <div className="leading-tight">
          <h1 className="text-lg font-bold tracking-wide text-slate-100">{SUBNET_NAME}</h1>
          <p className="num text-xs text-slate-500">SN{SUBNET_NETUID}</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="mt-9 space-y-2">
        {navItems.map(({ to, label, icon: Icon, end, gated }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition',
                isActive
                  ? 'bg-blue-600/25 text-white ring-1 ring-blue-400/40'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-white',
              )
            }
          >
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {gated && !authed && (
              <Lock size={14} className="text-slate-500" aria-label="Sign in required" />
            )}
          </NavLink>
        ))}
      </nav>

      {/* Network box — live data (React Query dedupes these queries) */}
      <div className="mt-auto rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm text-slate-400">Network</span>
          <span className="flex items-center gap-2 text-sm text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {health.isError ? 'Unknown' : 'Healthy'}
          </span>
        </div>
        <div className="space-y-3 text-sm">
          <Row label="Peers" value={health.data ? fmtInt(health.data.dht_peers) : '—'} tone="emerald" />
          <Row
            label="DHT / CPU"
            value={health.data ? `${fmtNum(health.data.system_cpu_percent, 1)}%` : '—'}
            tone="blue"
          />
          <Row label="Block Height" value={headBlock ? fmtInt(headBlock) : '—'} tone="blue" />
        </div>
      </div>

      <a
        href="https://docs.connito.ai"
        target="_blank"
        rel="noreferrer"
        className="mt-4 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm text-slate-300 transition hover:bg-slate-800"
      >
        Docs
        <ExternalLink size={16} />
      </a>
    </aside>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone: 'emerald' | 'blue' }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={cn('num', tone === 'emerald' ? 'text-emerald-400' : 'text-blue-400')}>
        {value}
      </span>
    </div>
  );
}
