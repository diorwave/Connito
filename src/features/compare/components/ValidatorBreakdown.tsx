import { Table, THead, TBody, Th, Td } from '@/components/ui/Table';
import { EmptyState } from '@/components/feedback/EmptyState';
import { fmtLoss, fmtWeight, fmtNum } from '@/lib/format';
import { cn } from '@/lib/cn';
import { winner, COLOR_A, COLOR_B, type Better } from '../utils';
import type { DerivedRow, Validator } from '@/features/leaderboard/utils/deriveRow';
import type { ValidatorMetric } from '@/api/types/leaderboard';

type Field = 'val_loss' | 'weight_submitted' | 'score_avg';

const FIELDS: { key: Field; label: string; better: Better; fmt: (v: number | null) => string }[] = [
  { key: 'val_loss', label: 'Val loss', better: 'lower', fmt: (v) => (v == null ? '—' : fmtLoss(v)) },
  { key: 'weight_submitted', label: 'Weight', better: 'higher', fmt: (v) => (v == null ? '—' : fmtWeight(v)) },
  { key: 'score_avg', label: 'Score', better: 'higher', fmt: (v) => (v == null ? '—' : fmtNum(v, 3)) },
];

/** Per-validator, how each side is scored — this is where standing differences originate. */
export function ValidatorBreakdown({
  a,
  b,
  validators,
}: {
  a: DerivedRow | null;
  b: DerivedRow | null;
  validators: Validator[];
}) {
  if (!a || !b) {
    return (
      <EmptyState
        title="Both miners must be in the current snapshot"
        hint="Per-validator scoring is only available for miners present this cycle."
      />
    );
  }

  const cell = (m: ValidatorMetric | undefined, f: Field) => (m ? m[f] : null);

  return (
    <Table>
      <THead>
        <tr>
          <Th>Validator</Th>
          {FIELDS.map((f) => (
            <Th key={f.key} align="right">
              <span className="inline-flex items-center gap-1">
                {f.label}
                <span className="text-2xs text-slate-600">(A·B)</span>
              </span>
            </Th>
          ))}
        </tr>
      </THead>
      <TBody>
        {validators.map((v) => {
          const ma = a.metricBySlot.get(v.slot);
          const mb = b.metricBySlot.get(v.slot);
          return (
            <tr key={v.slot} className="border-b border-border/50">
              <Td className="whitespace-nowrap">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: v.color }} />
                  <span className="text-slate-200">{v.name}</span>
                </span>
              </Td>
              {FIELDS.map((f) => {
                const av = cell(ma, f.key);
                const bv = cell(mb, f.key);
                const w = winner(av, bv, f.better);
                return (
                  <Td key={f.key} align="right" className="whitespace-nowrap">
                    <span
                      className={cn('num', w === 'a' ? 'font-bold' : 'text-slate-400')}
                      style={w === 'a' ? { color: COLOR_A } : undefined}
                    >
                      {f.fmt(av)}
                    </span>
                    <span className="px-1 text-slate-600">·</span>
                    <span
                      className={cn('num', w === 'b' ? 'font-bold' : 'text-slate-400')}
                      style={w === 'b' ? { color: COLOR_B } : undefined}
                    >
                      {f.fmt(bv)}
                    </span>
                  </Td>
                );
              })}
            </tr>
          );
        })}
      </TBody>
    </Table>
  );
}
