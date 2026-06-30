/**
 * THE SEAM. This is the ONLY module in the app that talks to the network.
 * Feature `api.ts` hooks and components call `apiGet` — nothing calls `fetch`
 * directly. To swap in a future custom backend (FastAPI, wallet-auth, etc.),
 * change the base URL in src/config/env.ts and/or this implementation; no
 * component or feature code needs to change.
 */

import { env } from '@/config/env';
import { getToken } from './authToken';

/** Normalised API error so the whole app can render failures consistently. */
export class ApiError extends Error {
  readonly status: number;
  readonly url: string;
  /** Stable error code from the backend ({error:{code,message}}), when present. */
  readonly code: string | null;
  constructor(message: string, status: number, url: string, code: string | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.url = url;
    this.code = code;
  }
}

const DEFAULT_TIMEOUT_MS = 20_000;

interface GetOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  /**
   * Override the API base. Defaults to the configured Connito base; pass `''`
   * to hit a same-origin path such as the `/taostats` dev proxy.
   */
  baseUrl?: string;
}

/**
 * Perform a typed GET against the configured API base.
 * @param path leading-slash path from src/api/endpoints.ts
 */
export async function apiGet<T>(path: string, opts: GetOptions = {}): Promise<T> {
  const base = opts.baseUrl ?? env.apiBaseUrl;
  const url = `${base}${path}`;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  // Combine an internal timeout with any caller-provided abort signal
  // (e.g. React Query cancelling a stale request).
  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
  const signal = opts.signal
    ? anySignal([opts.signal, timeoutController.signal])
    : timeoutController.signal;

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (timeoutController.signal.aborted) {
      throw new ApiError(`Request timed out after ${timeoutMs}ms`, 0, url);
    }
    if (err instanceof DOMException && err.name === 'AbortError') throw err; // caller cancelled
    throw new ApiError(err instanceof Error ? err.message : 'Network request failed', 0, url);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    throw new ApiError(`Request failed (${res.status} ${res.statusText})`, res.status, url);
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError('Invalid JSON in response', res.status, url);
  }
}

/**
 * Request against the v2 control BACKEND (not Connito). Attaches the operator JWT
 * as a Bearer header — auth header is applied ONLY here, never on Connito reads.
 * Parses the backend's normalized `{error:{code,message}}` body on failure.
 */
export async function backendRequest<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
  opts: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  const url = `${env.backendBaseUrl}${path}`;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const token = getToken();

  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
  const signal = opts.signal
    ? anySignal([opts.signal, timeoutController.signal])
    : timeoutController.signal;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (timeoutController.signal.aborted) {
      throw new ApiError(`Request timed out after ${timeoutMs}ms`, 0, url);
    }
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError(err instanceof Error ? err.message : 'Backend request failed', 0, url);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let code: string | null = null;
    let message = `Request failed (${res.status} ${res.statusText})`;
    try {
      const data = (await res.json()) as { error?: { code?: string; message?: string } };
      if (data?.error) {
        code = data.error.code ?? null;
        message = data.error.message ?? message;
      }
    } catch {
      // non-JSON error body; keep the default message
    }
    throw new ApiError(message, res.status, url, code);
  }

  if (res.status === 204) return undefined as T;
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError('Invalid JSON in response', res.status, url);
  }
}

export const backendGet = <T>(path: string, opts?: { signal?: AbortSignal }) =>
  backendRequest<T>('GET', path, undefined, opts);

export const backendPost = <T>(path: string, body?: unknown, opts?: { signal?: AbortSignal }) =>
  backendRequest<T>('POST', path, body, opts);

export const backendPut = <T>(path: string, body?: unknown, opts?: { signal?: AbortSignal }) =>
  backendRequest<T>('PUT', path, body, opts);

export const backendDelete = <T>(path: string, opts?: { signal?: AbortSignal }) =>
  backendRequest<T>('DELETE', path, undefined, opts);

/** Tiny polyfill for AbortSignal.any (combine several signals into one). */
function anySignal(signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  const onAbort = () => {
    controller.abort();
    for (const s of signals) s.removeEventListener('abort', onAbort);
  };
  for (const s of signals) {
    if (s.aborted) {
      controller.abort();
      break;
    }
    s.addEventListener('abort', onAbort);
  }
  return controller.signal;
}
