import { DEFAULT_MCP_BRIDGE_PORT } from './constants.ts';

export type McpBridgeConnectionState =
  | 'disabled'
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'auth_error';

export interface McpBridgeStatusSummary {
  enabled: boolean;
  state: McpBridgeConnectionState;
  port: number;
  hasToken: boolean;
  allowedOrigins: string[];
  connectedAt?: number;
  lastError?: string;
}

export function createDisabledMcpBridgeStatus(port: number = DEFAULT_MCP_BRIDGE_PORT) {
  return {
    enabled: false,
    state: 'disabled',
    port,
    hasToken: false,
    allowedOrigins: [],
  } satisfies McpBridgeStatusSummary;
}
