import { useAudit } from '../api';
import { Table, THead, TBody, Th, Td } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { fmtDateTime } from '@/lib/time';

/** Recent control actions from the append-only audit log (GET /audit). */
export function AuditList() {
  const { data, isLoading, isError } = useAudit(true);

  if (isLoading) return <Skeleton className="h-32" />;
  if (isError) return <EmptyState title="Audit log unavailable" />;
  if (!data || data.length === 0) return <EmptyState title="No actions yet" />;

  return (
    <Table>
      <THead>
        <tr>
          <Th>When</Th>
          <Th>Action</Th>
          <Th>Status</Th>
          <Th>Detail</Th>
        </tr>
      </THead>
      <TBody>
        {data.map((e) => (
          <tr key={e.id} className="border-b border-border/50">
            <Td className="num whitespace-nowrap text-2xs text-fg-muted">
              {fmtDateTime(Date.parse(e.ts) / 1000)}
            </Td>
            <Td className="num whitespace-nowrap text-xs text-fg">{e.action}</Td>
            <Td>
              <Badge
                tone={e.status === 'DONE' ? 'up' : e.status === 'FAILED' ? 'down' : 'neutral'}
              >
                {e.status}
              </Badge>
            </Td>
            <Td className="num max-w-md truncate text-2xs text-fg-faint" title={e.error ?? e.output ?? ''}>
              {e.error ?? e.output ?? '—'}
            </Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}
