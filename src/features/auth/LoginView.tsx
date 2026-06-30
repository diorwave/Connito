import { useState } from 'react';
import { Panel } from '@/components/ui/Panel';
import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useAuth } from './context';
import { requestChallenge, verifySignature } from './api';
import type { ChallengeResponse } from '@/api/types/control';
import { cn } from '@/lib/cn';

type Phase = 'idle' | 'challenged' | 'verifying';

export function LoginView() {
  const { login } = useAuth();
  const [hotkey, setHotkey] = useState('');
  const [challenge, setChallenge] = useState<ChallengeResponse | null>(null);
  const [signature, setSignature] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<unknown>(null);

  const onChallenge = async () => {
    setError(null);
    try {
      const c = await requestChallenge(hotkey.trim());
      setChallenge(c);
      setPhase('challenged');
      setSignature('');
    } catch (err) {
      setError(err);
    }
  };

  const onVerify = async (sig: string) => {
    if (!challenge) return;
    setError(null);
    setPhase('verifying');
    try {
      const res = await verifySignature(hotkey.trim(), challenge.nonce, sig.trim());
      login(res.token, { hotkey: res.hotkey, session_id: '', expires_at: res.expires_at });
    } catch (err) {
      setError(err);
      setPhase('challenged');
    }
  };

  const scriptCmd = challenge
    ? `python apps/api/scripts/sign_challenge.py <wallet> <hotkey> "${challenge.message}"`
    : '';

  return (
    <div className="mx-auto max-w-xl px-7 py-5">
      <Panel title="Operator sign-in">
        <div className="space-y-4">
          <p className="text-xs text-fg-muted">
            Control actions require a wallet-signature login. Sign a one-time challenge
            with your SN102 operator hotkey to obtain a session.
          </p>

          {/* 1. Hotkey */}
          <label className="block space-y-1">
            <span className="text-2xs uppercase tracking-wide text-fg-faint">Operator hotkey (SS58)</span>
            <input
              value={hotkey}
              onChange={(e) => setHotkey(e.target.value)}
              placeholder="5…"
              spellCheck={false}
              className="num w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-xs text-fg placeholder:text-fg-faint focus:border-accent-dim focus:outline-none"
            />
          </label>

          {/* Always available: nonces are single-use + expire (~5 min), so after a
              failed verify the operator must be able to fetch a fresh challenge. */}
          <button
            type="button"
            onClick={onChallenge}
            disabled={hotkey.trim().length < 47 || phase === 'verifying'}
            className="rounded border border-accent-dim bg-accent/10 px-3 py-1.5 text-xs text-accent transition-colors hover:bg-accent/20 disabled:opacity-40"
          >
            {challenge ? 'Request new challenge' : 'Request challenge'}
          </button>

          {/* 2. Challenge + signing */}
          {challenge && (
            <div className="space-y-3 rounded-md border border-border bg-bg-inset/40 p-3">
              <div>
                <div className="mb-1 text-2xs uppercase tracking-wide text-fg-faint">
                  Message to sign
                </div>
                <div className="flex items-center gap-2">
                  <code className="num break-all rounded bg-bg-inset px-2 py-1 text-2xs text-fg">
                    {challenge.message}
                  </code>
                  <CopyButton value={challenge.message} className="shrink-0" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-2xs uppercase tracking-wide text-fg-faint">
                    Sign the nonce with your hotkey & paste the signature
                  </span>
                  <Badge tone="neutral">headless</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <code className="num flex-1 break-all rounded bg-bg-inset px-2 py-1 text-2xs text-fg-muted">
                    {scriptCmd}
                  </code>
                  <CopyButton value={scriptCmd} className="shrink-0" />
                </div>
                <textarea
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="0x… signature"
                  rows={2}
                  spellCheck={false}
                  className="num w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-2xs text-fg placeholder:text-fg-faint focus:border-accent-dim focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onVerify(signature)}
                  disabled={phase === 'verifying' || signature.trim().length < 4}
                  className={cn(
                    'rounded border px-3 py-1.5 text-xs transition-colors disabled:opacity-40',
                    'border-up/50 bg-up/10 text-up hover:bg-up/20',
                  )}
                >
                  {phase === 'verifying' ? 'Verifying…' : 'Verify & sign in'}
                </button>
              </div>
            </div>
          )}

          {error != null && <ErrorState error={error} title="Sign-in failed" />}
        </div>
      </Panel>
    </div>
  );
}
