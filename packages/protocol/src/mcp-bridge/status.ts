import { DEFAULT_MCP_BRIDGE_PORT } from './constants.ts';

export type McpBridgeConnectionState =
  | 'disabled'
  | 'disconnected'
  | 'connecting'
  | 'pairing'
  | 'connected'
  | 'auth_error'
  | 'pairing_locked';

export interface McpBridgeStatusSummary {
  enabled: boolean;
  state: McpBridgeConnectionState;
  port: number;
  paired: boolean;
  allowedOrigins: string[];
  connectedAt?: number;
  lastError?: string;
}

export function createDisabledMcpBridgeStatus(port: number = DEFAULT_MCP_BRIDGE_PORT) {
  return {
    enabled: false,
    state: 'disabled',
    port,
    paired: false,
    allowedOrigins: [],
  } satisfies McpBridgeStatusSummary;
}
