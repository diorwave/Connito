import { type ReactNode } from 'react';
import { Gauge, Zap, Activity, Server } from 'lucide-react';
import { fmtOrDash } from '../format';
import type { HardwareSummary as Summary } from '@/api/types/hardware';

/** Four headline cards matching the design. ASIC aggregates (hashrate/power/efficiency)
 *  are null on training VPS hosts and render "—"; Online/Offline + temp/cpu are real. */
export function HardwareSummary({ summary }: { summary: Summary }) {
  const onlinePct =
    summary.total_miners > 0 ? Math.round((summary.online / summary.total_miners) * 100) : 0;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <Card icon={<Gauge size={18} />} label="Total Hashrate">
        <p className="num text-3xl font-bold text-white">
          {fmtOrDash(summary.total_hashrate_ths, ' TH/s', 2)}
        </p>
        <p className="mt-1 text-2xs text-slate-500">not reported on training VPS</p>
      </Card>

      <Card icon={<Zap size={18} />} label="Total Power">
        <p className="num text-3xl font-bold text-white">{fmtOrDash(summary.total_power_w, ' W')}</p>
        <p className="num mt-1 text-2xs text-slate-500">
          avg cpu {summary.avg_cpu_pct != null ? `${summary.avg_cpu_pct.toFixed(0)}%` : '—'}
        </p>
      </Card>

      <Card icon={<Activity size={18} />} label="Avg. Efficiency">
        <p className="num text-3xl font-bold text-white">
          {fmtOrDash(summary.avg_efficiency_jth, ' J/TH', 2)}
        </p>
        <p className="num mt-1 text-2xs text-slate-500">
          avg temp {summary.avg_temperature_c != null ? `${summary.avg_temperature_c.toFixed(0)} °C` : '—'}
        </p>
      </Card>

      <Card icon={<Server size={18} />} label="Online / Offline">
        <div className="flex items-center justify-between">
          <div>
            <p className="num text-3xl font-bold">
              <span className="text-emerald-400">{summary.online}</span>
              <span className="text-slate-600"> / </span>
              <span className="text-red-400">{summary.offline}</span>
            </p>
            <p className="mt-1 text-2xs text-emerald-400">{onlinePct}% Online</p>
          </div>
          <div
            className="h-12 w-12 shrink-0 rounded-full"
            style={{
              background: `conic-gradient(#34d399 ${onlinePct}%, #f87171 0)`,
              mask: 'radial-gradient(circle, transparent 55%, black 56%)',
              WebkitMask: 'radial-gradient(circle, transparent 55%, black 56%)',
            }}
            aria-hidden
          />
        </div>
      </Card>
    </div>
  );
}

function Card({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm text-slate-400">{label}</span>
        <span className="text-slate-500">{icon}</span>
      </div>
      {children}
    </div>
  );
}
