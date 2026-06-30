import { useAuth } from '@/features/auth/context';
import { LoginView } from '@/features/auth/LoginView';
import { ConnectionForm } from './components/ConnectionForm';
import { TrainerStatus } from './components/TrainerStatus';
import { ControlActions } from './components/ControlActions';
import { AuditList } from './components/AuditList';
import { LogConsole } from './components/LogConsole';
import { useConnection, useClearConnection } from './api';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { truncateMiddle } from '@/lib/format';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

/**
 * Control plane (v2): the operator (1) signs in with their hotkey, (2) connects
 * their VPS (IP + SSH key, held in memory per session), then (3) controls the
 * trainer over SSH. Reads stay on Connito; control goes through the backend.
 */
export function ControlPage() {
  useDocumentTitle('Control · Connito SN102');
  const { status, session, logout } = useAuth();
  const authed = status === 'authenticated' && !!session;
  const conn = useConnection(authed);
  const clearConn = useClearConnection();

  if (status === 'loading') {
    return (
      <div className="px-7 py-5">
        <Skeleton className="mx-auto h-64 max-w-xl rounded-2xl" />
      </div>
    );
  }
  if (!authed) {
    return <LoginView />;
  }
  if (conn.isLoading) {
    return (
      <div className="px-7 py-5">
        <Skeleton className="mx-auto h-64 max-w-xl rounded-2xl" />
      </div>
    );
  }

  const connected = conn.data?.configured === true;

  return (
    <div className="space-y-5 px-7 py-5">
      <div className="flex items-center justify-between">
        <div className="leading-tight">
          <h1 className="text-sm font-semibold text-fg">Miner control</h1>
          <p className="num text-2xs text-fg-faint" title={session.hotkey}>
            operator {truncateMiddle(session.hotkey, 6, 6)}
            {connected && conn.data?.host && (
              <>
                {' · '}
                <span className="text-fg-muted">
                  {conn.data.user}@{conn.data.host}:{conn.data.port}
                </span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {connected && (
            <button
              type="button"
              onClick={() => clearConn.mutate()}
              className="rounded border border-border-strong px-2 py-1 text-2xs uppercase tracking-wide text-fg-muted transition-colors hover:border-warn/50 hover:text-warn"
            >
              Disconnect VPS
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="rounded border border-border-strong px-2 py-1 text-2xs uppercase tracking-wide text-fg-muted transition-colors hover:border-down/50 hover:text-down"
          >
            Sign out
          </button>
        </div>
      </div>

      {!connected ? (
        <ConnectionForm />
      ) : (
        <>
          <Panel title="Trainer status">
            <TrainerStatus />
          </Panel>

          <Panel title="Actions">
            <ControlActions />
          </Panel>

          <Panel title="Recent actions (audit log)">
            <AuditList />
          </Panel>
        </>
      )}

      {/* Live terminal of backend SSH activity — visible in both states so failed
          connection attempts can be diagnosed here. */}
      <LogConsole enabled={authed} />
    </div>
  );
}
