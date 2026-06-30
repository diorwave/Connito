import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { truncateMiddle } from '@/lib/format';
import type { LeaderboardRow } from '@/api/types/leaderboard';

/** Identity header for a miner: uid switcher, hotkey, HF checkpoint, cohort. */
export function MinerHeader({ uid, row }: { uid: string; row: LeaderboardRow | null }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(uid);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = draft.trim();
    if (next && next !== uid) navigate(`/miner/${next}`);
  };

  const hfUrl =
    row?.hf_repo_id != null
      ? `https://huggingface.co/${row.hf_repo_id}${row.hf_revision ? `/tree/${row.hf_revision}` : ''}`
      : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="text-2xs uppercase tracking-wide text-fg-faint">Miner</span>
            <span className="num text-xl text-accent">{uid}</span>
            {row && (
              <Badge tone={row.cohort_group === 'tail' ? 'neutral' : 'accent'}>
                {row.cohort_group}
              </Badge>
            )}
          </div>
          {row && (
            <div className="num mt-0.5 text-2xs text-fg-faint" title={row.hotkey}>
              {truncateMiddle(row.hotkey, 8, 6)}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {hfUrl && (
          <a
            href={hfUrl}
            target="_blank"
            rel="noreferrer"
            className="num rounded border border-border bg-bg-inset px-2 py-1 text-2xs text-fg-muted transition-colors hover:border-accent-dim hover:text-accent"
            title={`${row?.hf_repo_id} @ ${row?.hf_revision ?? 'HEAD'}`}
          >
            {row?.hf_repo_id}
            {row?.hf_revision ? ` @ ${row.hf_revision}` : ''}
          </a>
        )}
        <form onSubmit={submit} className="flex items-center gap-1">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            inputMode="numeric"
            className="num w-20 rounded border border-border bg-bg-inset px-2 py-1 text-xs text-fg focus:border-accent-dim focus:outline-none"
            aria-label="Go to miner UID"
          />
          <button
            type="submit"
            className="rounded border border-border-strong px-2 py-1 text-2xs uppercase tracking-wide text-fg-muted transition-colors hover:border-accent-dim hover:text-accent"
          >
            Go
          </button>
        </form>
      </div>
    </div>
  );
}
