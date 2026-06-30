import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getToken, setToken } from '@/api/authToken';
import { ApiError } from '@/api/client';
import { fetchSession } from './api';
import { AuthContext, type AuthState } from './context';
import type { SessionInfo } from '@/api/types/control';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [status, setStatus] = useState<AuthState['status']>(getToken() ? 'loading' : 'anonymous');

  // On load, if a token is stored, validate it with the backend.
  useEffect(() => {
    if (!getToken()) return;
    let cancelled = false;
    fetchSession()
      .then((s) => {
        if (cancelled) return;
        setSession(s);
        setStatus('authenticated');
      })
      .catch((err) => {
        if (cancelled) return;
        // Invalid/expired token (401) → drop it. Network errors keep it for retry.
        if (err instanceof ApiError && err.status === 401) setToken(null);
        setSession(null);
        setStatus('anonymous');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback((token: string, s: SessionInfo) => {
    setToken(token);
    setSession(s);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setSession(null);
    setStatus('anonymous');
  }, []);

  const value = useMemo<AuthState>(
    () => ({ session, status, login, logout }),
    [session, status, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
