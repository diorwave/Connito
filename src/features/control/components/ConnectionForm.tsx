import { useRef, useState, type ChangeEvent } from 'react';
import { Panel } from '@/components/ui/Panel';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useSetConnection } from '../api';

/** Operator enters their VPS IP + SSH key after auth. Held in memory on the backend
 *  for this session only — never persisted. */
export function ConnectionForm() {
  const setConn = useSetConnection();
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [user, setUser] = useState('connito');
  const [privateKey, setPrivateKey] = useState('');
  const [keyFileName, setKeyFileName] = useState<string | null>(null);
  const [hostKey, setHostKey] = useState('');
  const keyFileRef = useRef<HTMLInputElement>(null);

  // Read the chosen private-key file in the browser and load its text into the form.
  // Nothing touches disk on the server — only the key string is sent, exactly as if pasted.
  const onKeyFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPrivateKey(String(reader.result ?? ''));
      setKeyFileName(file.name);
    };
    reader.readAsText(file);
    e.target.value = ''; // allow re-selecting the same file
  };

  const submit = () => {
    setConn.mutate({
      host: host.trim(),
      port: Number(port) || 22,
      user: user.trim() || 'connito',
      private_key: privateKey,
      host_key: hostKey.trim() || null,
    });
  };

  const ready = host.trim().length > 0 && privateKey.trim().length > 0;

  return (
    <div className="mx-auto max-w-xl">
      <Panel title="Connect your VPS">
        <div className="space-y-4">
          <p className="text-xs text-fg-muted">
            Enter the VPS that runs your trainer and a dedicated SSH private key. The key is
            held in memory for this session only — never written to disk, logs, or the
            database — and is dropped on sign-out.
          </p>

          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block space-y-1">
              <span className="text-2xs uppercase tracking-wide text-fg-faint">VPS IP / host</span>
              <input
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="203.0.113.10"
                spellCheck={false}
                className="num w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-xs text-fg placeholder:text-fg-faint focus:border-accent-dim focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-2xs uppercase tracking-wide text-fg-faint">Port</span>
              <input
                value={port}
                onChange={(e) => setPort(e.target.value)}
                inputMode="numeric"
                className="num w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-xs text-fg focus:border-accent-dim focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-2xs uppercase tracking-wide text-fg-faint">SSH user</span>
            <input
              value={user}
              onChange={(e) => setUser(e.target.value)}
              spellCheck={false}
              className="num w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-xs text-fg focus:border-accent-dim focus:outline-none"
            />
          </label>

          <div className="block space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-2xs uppercase tracking-wide text-fg-faint">
                SSH private key (dedicated, unencrypted)
              </span>
              <Badge tone="warn">in-memory</Badge>
            </div>

            {/* No `accept` filter: SSH private keys are usually extensionless
                (id_ed25519, id_rsa, dashboard_ssh_key), and an accept list makes
                file dialogs hide them. We read the file as text regardless. */}
            <input
              ref={keyFileRef}
              type="file"
              onChange={onKeyFile}
              className="hidden"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => keyFileRef.current?.click()}
                className="rounded border border-accent-dim bg-accent/10 px-3 py-1.5 text-xs text-accent transition-colors hover:bg-accent/20"
              >
                Upload key file…
              </button>
              {keyFileName ? (
                <span className="num truncate text-2xs text-up" title={keyFileName}>
                  ✓ {keyFileName} loaded
                </span>
              ) : (
                <span className="text-2xs text-fg-faint">
                  e.g. ~/.ssh/id_ed25519 (the private key, not the .pub)
                </span>
              )}
            </div>

            <details className="pt-1">
              <summary className="cursor-pointer text-2xs text-fg-faint hover:text-fg-muted">
                …or paste the key text
              </summary>
              <textarea
                value={privateKey}
                onChange={(e) => {
                  setPrivateKey(e.target.value);
                  setKeyFileName(null);
                }}
                placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n…'}
                rows={5}
                spellCheck={false}
                className="num mt-1 w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-2xs text-fg placeholder:text-fg-faint focus:border-accent-dim focus:outline-none"
              />
            </details>
          </div>

          <label className="block space-y-1">
            <span className="text-2xs uppercase tracking-wide text-fg-faint">
              Host key (optional — paste from `ssh-keyscan`; omit to trust on first use)
            </span>
            <input
              value={hostKey}
              onChange={(e) => setHostKey(e.target.value)}
              placeholder="ssh-ed25519 AAAA…"
              spellCheck={false}
              className="num w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-2xs text-fg placeholder:text-fg-faint focus:border-accent-dim focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={submit}
            disabled={!ready || setConn.isPending}
            className="rounded border border-accent-dim bg-accent/10 px-3 py-1.5 text-xs text-accent transition-colors hover:bg-accent/20 disabled:opacity-40"
          >
            {setConn.isPending ? 'Connecting…' : 'Save connection'}
          </button>

          {setConn.isError && <ErrorState error={setConn.error} title="Could not save connection" />}
        </div>
      </Panel>
    </div>
  );
}
