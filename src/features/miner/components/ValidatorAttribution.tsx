import { Table, THead, TBody, Th, Td } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { SubmissionStatus } from '@/features/leaderboard/components/SubmissionStatus';
import { EmptyState } from '@/components/feedback/EmptyState';
import { fmtWeight, fmtLoss, fmtNum } from '@/lib/format';
import type { LeaderboardRow, ValidatorHealth } from '@/api/types/leaderboard';
import type { StatusCodeMap } from '@/lib/codes';

/** Per-validator scoring breakdown for one miner. */
export function ValidatorAttribution({
  row,
  validatorHealth,
  codes,
}: {
  row: LeaderboardRow;
  validatorHealth: ValidatorHealth[];
  codes: StatusCodeMap | undefined;
}) {
  const nameBySlot = new Map(validatorHealth.map((v) => [v.validator_slot, v.validator_name]));
  const assigned = new Set(row.assigned_validator_slots);

  if (row.validator_metrics.length === 0) {
    return <EmptyState title="No validator attribution for this miner" />;
  }

  return (
    <Table>
      <THead>
        <tr>
          <Th>Validator</Th>
          <Th>Role</Th>
          <Th align="right">Weight</Th>
          <Th align="right">Val loss</Th>
          <Th align="right">Score avg</Th>
          <Th align="right">Score now</Th>
          <Th align="right">Rank</Th>
          <Th>Status</Th>
        </tr>
      </THead>
      <TBody>
        {row.validator_metrics.map((m) => (
          <tr key={m.validator_slot} className="border-b border-border/50">
            <Td>
              <div className="flex items-center gap-2">
                <span className="num text-fg-faint">#{m.validator_slot}</span>
                <span className="text-fg">
                  {nameBySlot.get(m.validator_slot) ?? `slot ${m.validator_slot}`}
                </span>
                {assigned.has(m.validator_slot) && <Badge tone="accent">assigned</Badge>}
              </div>
            </Td>
            <Td>
              <span className="text-xs text-fg-muted">{m.assignment_role}</span>
            </Td>
            <Td align="right" className="num">
              {fmtWeight(m.weight_submitted)}
            </Td>
            <Td align="right" className="num text-fg-muted">
              {fmtLoss(m.val_loss)}
            </Td>
            <Td align="right" className="num text-fg-muted">
              {fmtNum(m.score_avg, 3)}
            </Td>
            <Td align="right" className="num text-fg-muted">
              {fmtNum(m.score_latest, 3)}
            </Td>
            <Td align="right" className="num text-fg-muted">
              {m.rank !== null ? `${m.rank}/${m.rank_total}` : `—/${m.rank_total}`}
            </Td>
            <Td>
              <SubmissionStatus code={m.eval_status_code} codes={codes} />
            </Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}
