import type { MCP_BRIDGE_PROTOCOL_VERSION } from './wire-constants.ts';

export type RelayErrorCode =
  | 'EXTENSION_NOT_CONNECTED'
  | 'AUTH_FAILED'
  | 'PAIRING_LOCKED'
  | 'PROTOCOL_MISMATCH'
  | 'TIMEOUT'
  | 'EXECUTION_FAILED';

/** Handshake and keepalive control frames (no jsonrpc field). */
export type BridgeControlFrame =
  | {
      type: 'auth';
      protocolVersion: typeof MCP_BRIDGE_PROTOCOL_VERSION;
      token: string;
      role: 'extension' | 'client';
      clientVersion?: string;
    }
  | {
      type: 'auth_ok';
      protocolVersion: typeof MCP_BRIDGE_PROTOCOL_VERSION;
      hubId: string;
      extensionConnected: boolean;
    }
  | { type: 'auth_error'; code: 'AUTH_FAILED' | 'PROTOCOL_MISMATCH'; message: string }
  | {
      type: 'pair';
      protocolVersion: typeof MCP_BRIDGE_PROTOCOL_VERSION;
      clientVersion?: string;
    }
  | {
      type: 'pair_ok';
      protocolVersion: typeof MCP_BRIDGE_PROTOCOL_VERSION;
      token: string;
      hubId: string;
      extensionConnected: boolean;
    }
  | { type: 'pair_error'; code: 'PAIRING_LOCKED' | 'PROTOCOL_MISMATCH'; message: string }
  | { type: 'unpair' }
  | { type: 'unpair_ok' }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number };
