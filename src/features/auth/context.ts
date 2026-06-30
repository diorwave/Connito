import { createContext, useContext } from 'react';
import type { SessionInfo } from '@/api/types/control';

export interface AuthState {
  session: SessionInfo | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  /** Store a freshly-issued JWT + session and mark authenticated. */
  login: (token: string, session: SessionInfo) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
