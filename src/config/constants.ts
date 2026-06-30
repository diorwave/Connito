/** App-wide constants that are not environment-dependent. */

export const SUBNET_NETUID = 102;
export const SUBNET_NAME = 'Connito';

/** Average Bittensor block time (seconds). Used to estimate phase ETAs. */
export const BLOCK_TIME_SECONDS = 12;

/** Query keys, centralised so cache invalidation stays consistent. */
export const queryKeys = {
  leaderboard: ['leaderboard'] as const,
  networkHealth: ['network-health'] as const,
  validatorStatus: ['validator-status'] as const,
  statusCodes: ['eval-status-codes'] as const,
  immunity: ['immunity'] as const,
  health: ['healthz'] as const,
  minerHistory: (uid: string) => ['miner-history', uid] as const,
  controlStatus: ['control-status'] as const,
  controlConnection: ['control-connection'] as const,
  controlLogs: ['control-logs'] as const,
  audit: ['audit'] as const,
  pins: ['pins'] as const,
  hardware: ['hardware'] as const,
  cycles: ['cycles'] as const,
  cyclesMiner: (uid: string) => ['cycles-miner', uid] as const,
};
