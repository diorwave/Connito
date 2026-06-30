import { Table, THead, TBody, Th, Td } from '@/components/ui/Table';
import { StatusPill } from '@/components/ui/StatusPill';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { fmtInt, fmtPct, truncateMiddle } from '@/lib/format';
import { fmtDuration } from '@/lib/time';
import { useValidatorStatus } from '../api';
import type { ValidatorHealth } from '@/api/types/leaderboard';

/**
 * Per-validator health table. Combines the leaderboard `meta.validator_health`
 * (liveness, scoring counts) with v2 validator-status (vtrust, weight-set age).
 */
export function NetworkHealthBar({ validatorHealth }: { validatorHealth: ValidatorHealth[] }) {
  const { data: vstatus } = useValidatorStatus();
  const statusBySlot = new Map((vstatus ?? []).map((v) => [v.validator_slot, v]));

  if (validatorHealth.length === 0) {
    return <EmptyState title="No validator health reported" />;
  }

  return (
    <Table>
      <THead>
        <tr>
          <Th>Validator</Th>
          <Th>State</Th>
          <Th align="right">vTrust</Th>
          <Th align="right">Scored</Th>
          <Th align="right">Failed</Th>
          <Th align="right">Weight set</Th>
          <Th align="right">Chain block</Th>
        </tr>
      </THead>
      <TBody>
        {validatorHealth.map((v) => {
          const vs = statusBySlot.get(v.validator_slot);
          const live = v.validator_status === 'live';
          return (
            <tr key={v.validator_slot} className="border-b border-border/50">
              <Td>
                <div className="flex items-center gap-2">
                  <span className="num text-fg-faint">#{v.validator_slot}</span>
                  <span className="text-fg">{v.validator_name}</span>
                  {vs && (
                    <span className="num text-2xs text-fg-faint" title={vs.validator_hotkey}>
                      {truncateMiddle(vs.validator_hotkey, 4, 4)}
                    </span>
                  )}
                </div>
              </Td>
              <Td>
                <div className="flex items-center gap-2">
                  <StatusPill
                    status={
                      live ? 'ok' : v.validator_status === 'unconfigured' ? 'unknown' : 'warn'
                    }
                    label={v.validator_status}
                  />
                  {!v.prom_reachable && live && <Badge tone="warn">no prom</Badge>}
                </div>
              </Td>
              <Td align="right" className="num">
                {vs ? fmtPct(vs.vtrust, 1) : '—'}
              </Td>
              <Td align="right" className="num text-fg-muted">
                {fmtInt(v.scored_count)}
              </Td>
              <Td align="right" className="num text-fg-muted">
                {fmtInt(v.failed_count)}
              </Td>
              <Td align="right" className="num text-fg-muted">
                {vs?.last_weight_set_age_seconds != null
                  ? fmtDuration(vs.last_weight_set_age_seconds) + ' ago'
                  : '—'}
              </Td>
              <Td align="right" className="num text-fg-muted">
                {v.last_chain_update_block != null ? fmtInt(v.last_chain_update_block) : '—'}
              </Td>
            </tr>
          );
        })}
      </TBody>
    </Table>
  );
}
