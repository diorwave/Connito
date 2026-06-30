import { backendGet, backendPost } from '@/api/client';
import { backendEndpoints } from '@/api/endpoints';
import type {
  ChallengeResponse,
  SessionInfo,
  VerifyResponse,
} from '@/api/types/control';

/** Request a single-use challenge nonce for a hotkey. */
export function requestChallenge(hotkey: string): Promise<ChallengeResponse> {
  return backendPost<ChallengeResponse>(backendEndpoints.authChallenge, { hotkey });
}

/** Submit the signed nonce; on success the backend returns a JWT. */
export function verifySignature(
  hotkey: string,
  nonce: string,
  signature: string,
): Promise<VerifyResponse> {
  return backendPost<VerifyResponse>(backendEndpoints.authVerify, {
    hotkey,
    nonce,
    signature,
  });
}

/** Validate a stored JWT against the backend (used on app load). */
export function fetchSession(): Promise<SessionInfo> {
  return backendGet<SessionInfo>(backendEndpoints.authSession);
}
