import { useRef, useState, type ChangeEvent } from 'react';
import { X } from 'lucide-react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useAddMiner } from '../api';

/** Modal to register a miner server (host + SSH key). The key is sent to the backend
 *  and held in memory only — same model as the Control page connection. */
export function AddMinerDialog({ onClose }: { onClose: () => void }) {
  const add = useAddMiner();
  const [label, setLabel] = useState('');
  const [model, setModel] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [user, setUser] = useState('connito');
  const [privateKey, setPrivateKey] = useState('');
  const [keyFileName, setKeyFileName] = useState<string | null>(null);
  const keyFileRef = useRef<HTMLInputElement>(null);

  const onKeyFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPrivateKey(String(reader.result ?? ''));
      setKeyFileName(file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const ready = host.trim().length > 0 && privateKey.trim().length > 0;

  const submit = () => {
    add.mutate(
      {
        host: host.trim(),
        port: Number(port) || 22,
        user: user.trim() || 'connito',
        private_key: privateKey,
        host_key: null,
        model: model.trim() || null,
        label: label.trim() || null,
      },
      { onSuccess: () => onClose() },
    );
  };

  const field =
    'num w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-xs text-fg placeholder:text-fg-faint focus:border-accent-dim focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-fg">Add Miner</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-fg-faint transition-colors hover:text-fg"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-2xs uppercase tracking-wide text-fg-faint">Miner ID (optional)</span>
              <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="auto: MINER-00X" className={field} />
            </label>
            <label className="block space-y-1">
              <span className="text-2xs uppercase tracking-wide text-fg-faint">Model (optional)</span>
              <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. A100 node" className={field} />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block space-y-1">
              <span className="text-2xs uppercase tracking-wide text-fg-faint">VPS IP / host</span>
              <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="203.0.113.10" spellCheck={false} className={field} />
            </label>
            <label className="block space-y-1">
              <span className="text-2xs uppercase tracking-wide text-fg-faint">Port</span>
              <input value={port} onChange={(e) => setPort(e.target.value)} inputMode="numeric" className={field} />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-2xs uppercase tracking-wide text-fg-faint">SSH user</span>
            <input value={user} onChange={(e) => setUser(e.target.value)} spellCheck={false} className={field} />
          </label>

          <div className="space-y-1">
            <span className="text-2xs uppercase tracking-wide text-fg-faint">SSH private key (unencrypted)</span>
            <input ref={keyFileRef} type="file" onChange={onKeyFile} className="hidden" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => keyFileRef.current?.click()}
                className="rounded border border-accent-dim bg-accent/10 px-3 py-1.5 text-xs text-accent transition-colors hover:bg-accent/20"
              >
                Upload key file…
              </button>
              {keyFileName ? (
                <span className="num truncate text-2xs text-up">✓ {keyFileName}</span>
              ) : (
                <span className="text-2xs text-fg-faint">or paste below</span>
              )}
            </div>
            <textarea
              value={privateKey}
              onChange={(e) => {
                setPrivateKey(e.target.value);
                setKeyFileName(null);
              }}
              placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n…'}
              rows={4}
              spellCheck={false}
              className="num mt-1 w-full rounded border border-border bg-bg-inset px-2 py-1.5 text-2xs text-fg placeholder:text-fg-faint focus:border-accent-dim focus:outline-none"
            />
          </div>

          {add.isError && <ErrorState error={add.error} title="Could not add miner" />}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-border-strong px-3 py-1.5 text-xs text-fg-muted transition-colors hover:text-fg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!ready || add.isPending}
              className="rounded border border-accent-dim bg-accent/10 px-3 py-1.5 text-xs text-accent transition-colors hover:bg-accent/20 disabled:opacity-40"
            >
              {add.isPending ? 'Adding…' : 'Add Miner'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
