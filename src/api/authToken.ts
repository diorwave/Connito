/**
 * Holds the operator's backend JWT. Lives in the api seam (not a feature) so the
 * client can read it without importing feature code. The auth feature is the only
 * writer (via setToken). Persisted to localStorage so a refresh keeps the session.
 */
const STORAGE_KEY = 'connito.jwt';

let current: string | null = readInitial();

function readInitial(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return current;
}

export function setToken(token: string | null): void {
  current = token;
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage failures (private mode, etc.)
  }
}

export function clearToken(): void {
  setToken(null);
}
