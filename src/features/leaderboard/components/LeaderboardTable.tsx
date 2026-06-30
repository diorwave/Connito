import { useCallback, useMemo, useState } from 'react';
import { Table, THead, TBody, SortableTh, Th, Td } from '@/components/ui/Table';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PinButton } from '@/components/ui/PinButton';
import { LeaderboardRow } from './LeaderboardRow';
import { useSort, type SortColumn, type SortDir } from '../hooks/useSort';
import { validatorEmptyReason, type DerivedRow, type Validator } from '../utils/deriveRow';
import { cn } from '@/lib/cn';
import { usePagination } from '@/hooks/usePagination';
import { Pagination } from '@/components/ui/Pagination';

const PAGE_SIZE = 25;

interface Props {
  rows: DerivedRow[];
  validators: Validator[];
  highlightUid?: number;
  /** Pins (login-only). Empty/undefined ⇒ no pin controls, normal table. */
  pinnedUids?: Set<number>;
  canPin?: boolean;
  onTogglePin?: (uid: number) => void;
}

const NO_PINS: Set<number> = new Set();

interface RenderCol {
  id: string;
  label: string;
  align: 'left' | 'right';
  accessor?: (r: DerivedRow) => number | null;
  defaultDir?: SortDir;
  color?: string;
  /** Shrink the column to its content width (leading id columns). */
  fit?: boolean;
  /** For validator columns whose health isn't 'live': a short status note for the header. */
  statusNote?: string;
}

export function LeaderboardTable({
  rows,
  validators,
  highlightUid,
  pinnedUids = NO_PINS,
  canPin = false,
  onTogglePin,
}: Props) {
  // Columns: #, UID, Hotkey (shrunk to content), then one weight·loss column per
  // validator. All headers left-aligned.
  const renderCols = useMemo<RenderCol[]>(() => {
    const base: RenderCol[] = [
      { id: 'rank', label: '#', align: 'left', accessor: (r) => r.rank, defaultDir: 'asc', fit: true },
      { id: 'uid', label: 'UID', align: 'left', accessor: (r) => r.uid, defaultDir: 'asc', fit: true },
      { id: 'hotkey', label: 'Hotkey', align: 'left', fit: true },
    ];
    const valCols: RenderCol[] = validators.map((v) => ({
      id: `v${v.slot}`,
      label: v.name,
      align: 'left',
      defaultDir: 'desc',
      color: v.color,
      statusNote: validatorEmptyReason(v)?.label,
      accessor: (r) => r.metricBySlot.get(v.slot)?.weight_submitted ?? null,
    }));
    return [...base, ...valCols];
  }, [validators]);

  const sortColumns = useMemo<SortColumn<DerivedRow>[]>(
    () =>
      renderCols
        .filter((c) => c.accessor)
        .map((c) => ({ id: c.id, accessor: c.accessor!, defaultDir: c.defaultDir })),
    [renderCols],
  );

  const { sorted, toggle, dirFor } = useSort(rows, sortColumns, 'rank');
  const [expandedUid, setExpandedUid] = useState<number | null>(null);

  const onToggle = useCallback(
    (uid: number) => setExpandedUid((cur) => (cur === uid ? null : uid)),
    [],
  );

  const validatorsSig = useMemo(
    () => validators.map((v) => `${v.slot}:${v.name}`).join('|'),
    [validators],
  );

  const handleTogglePin = useCallback((uid: number) => onTogglePin?.(uid), [onTogglePin]);

  // Partition the sorted rows: pinned float to the TOP (in rank order), the rest keep
  // the active column sort. Pinned UIDs not in this snapshot get a placeholder row.
  const { pinnedRows, restRows, missingPinned } = useMemo(() => {
    if (pinnedUids.size === 0) {
      return { pinnedRows: [] as DerivedRow[], restRows: sorted, missingPinned: [] as number[] };
    }
    const present = new Set(sorted.map((r) => r.uid));
    const pinned = sorted.filter((r) => pinnedUids.has(r.uid)).sort((a, b) => a.rank - b.rank);
    const rest = sorted.filter((r) => !pinnedUids.has(r.uid));
    const missing = [...pinnedUids].filter((uid) => !present.has(uid)).sort((a, b) => a - b);
    return { pinnedRows: pinned, restRows: rest, missingPinned: missing };
  }, [sorted, pinnedUids]);

  const renderRow = (row: DerivedRow) => (
    <LeaderboardRow
      key={row.uid}
      row={row}
      validators={validators}
      validatorsSig={validatorsSig}
      highlight={row.uid === highlightUid}
      expanded={row.uid === expandedUid}
      colSpan={renderCols.length}
      onToggle={onToggle}
      pinned={pinnedUids.has(row.uid)}
      canPin={canPin}
      onTogglePin={handleTogglePin}
    />
  );

  // Pinned rows always show on top; the rest paginate.
  const pager = usePagination(restRows, PAGE_SIZE);

  if (rows.length === 0) {
    return <EmptyState title="No miners in this snapshot" />;
  }

  return (
    <>
    <Table>
      <THead>
        <tr>
          {renderCols.map((c) => {
            const label = c.color ? (
              <span className="inline-flex flex-col items-start leading-tight">
                <span className="font-bold" style={{ color: c.color }}>
                  {c.label}
                </span>
                {c.statusNote && (
                  <span className="text-[9px] font-normal uppercase tracking-wide text-fg-faint">
                    {c.statusNote}
                  </span>
                )}
              </span>
            ) : (
              c.label
            );
            // Tighten the gap between the UID and Hotkey columns: trim the Hotkey
            // header's left padding (matched on the body row below).
            const colClass = cn(
              c.fit && 'w-px whitespace-nowrap',
              c.id === 'hotkey' && '!pl-1',
            );
            return c.accessor ? (
              <SortableTh key={c.id} align={c.align} dir={dirFor(c.id)} onClick={() => toggle(c.id)} className={colClass}>
                {label}
              </SortableTh>
            ) : (
              <Th key={c.id} align={c.align} className={colClass}>
                {label}
              </Th>
            );
          })}
        </tr>
      </THead>
      <TBody>
        {missingPinned.map((uid) => (
          <MissingPinnedRow
            key={`missing-${uid}`}
            uid={uid}
            colSpan={renderCols.length}
            onUnpin={() => handleTogglePin(uid)}
          />
        ))}
        {pinnedRows.map(renderRow)}
        {pager.pageItems.map(renderRow)}
      </TBody>
    </Table>
    <Pagination
      page={pager.page}
      totalPages={pager.totalPages}
      total={pager.total}
      start={pager.start}
      end={pager.end}
      onPage={pager.setPage}
      noun="miners"
    />
    </>
  );
}

/** Placeholder for a pinned miner that isn't in the current snapshot. */
function MissingPinnedRow({
  uid,
  colSpan,
  onUnpin,
}: {
  uid: number;
  colSpan: number;
  onUnpin: () => void;
}) {
  return (
    <tr className="border-b border-l-2 border-border/50 border-l-accent bg-accent/[0.06]">
      <Td className="whitespace-nowrap text-fg-faint">—</Td>
      <Td className="whitespace-nowrap">
        <div className="flex items-center gap-2">
          <PinButton pinned onToggle={onUnpin} />
          <span className="num text-accent">{uid}</span>
        </div>
      </Td>
      <td colSpan={colSpan - 2} className="px-3 py-1.5 text-2xs text-fg-faint">
        not in current cycle
      </td>
    </tr>
  );
}
