/** Types for the v2 control backend (auth + control + audit). */

export interface ChallengeResponse {
  nonce: string;
  expires_at: number;
  message: string;
}

export interface VerifyResponse {
  token: string;
  expires_at: number;
  hotkey: string;
}

export interface SessionInfo {
  hotkey: string;
  session_id: string;
  expires_at: number;
}

export type ControlActionName =
  | 'restart_trainer'
  | 'stop_trainer'
  | 'start_trainer'
  | 'get_status';

export interface ControlResult {
  action: ControlActionName;
  status: 'DONE' | 'FAILED';
  exit_code: number | null;
  output: string | null;
  error: string | null;
  audit_id: string;
}

export interface StatusReport {
  reachable: boolean;
  trainer_up: boolean | null;
  raw: string | null;
  error: string | null;
}

export interface ConnectionInfo {
  configured: boolean;
  host: string | null;
  port: number | null;
  user: string | null;
  host_key_pinned: boolean;
}

export interface ConnectionRequest {
  host: string;
  port: number;
  user: string;
  private_key: string;
  host_key?: string | null;
}

export interface AuditEntry {
  id: string;
  ts: string;
  hotkey: string;
  action: string;
  status: string;
  output: string | null;
  error: string | null;
}

export interface ControlLogLine {
  seq: number;
  ts: number; // epoch seconds
  level: string; // INFO | WARNING | ...
  name: string; // e.g. "ssh.metrics"
  message: string;
}

export interface ControlLogs {
  lines: ControlLogLine[];
}
