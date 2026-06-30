/** Registered miner-server hardware + live SSH metrics (control backend). */

export interface HardwareMetrics {
  status: 'online' | 'offline';
  online: boolean;
  /** ASIC-only metrics — null on a training VPS (render as "—"). */
  hashrate_ths: number | null;
  power_w: number | null;
  efficiency_jth: number | null;
  /** Real compute efficiency: GPU utilization per watt (%/W). */
  efficiency_util_per_w: number | null;
  /** Real system metrics over SSH. */
  temperature_c: number | null;
  uptime_seconds: number | null;
  cpu_pct: number | null;
  mem_pct: number | null;
  cores: number | null;
  gpu_count: number | null;
  gpu_util_pct: number | null;
  gpu_mem_pct: number | null;
  error: string | null;
}

export interface HardwareItem {
  id: string;
  label: string;
  model: string | null;
  host: string;
  port: number;
  user: string;
  key_loaded: boolean;
  metrics: HardwareMetrics;
}

export interface HardwareSummary {
  total_miners: number;
  online: number;
  offline: number;
  total_hashrate_ths: number | null;
  total_power_w: number | null;
  avg_efficiency_jth: number | null;
  avg_temperature_c: number | null;
  avg_cpu_pct: number | null;
}

export interface HardwareListResponse {
  items: HardwareItem[];
  summary: HardwareSummary;
}

export interface HardwareCreate {
  host: string;
  port?: number;
  user?: string;
  private_key: string;
  host_key?: string | null;
  model?: string | null;
  label?: string | null;
}
