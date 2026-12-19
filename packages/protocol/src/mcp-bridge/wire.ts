import type { MCP_BRIDGE_PROTOCOL_VERSION } from './constants.ts';

export type McpErrorCode =
  | 'EXTENSION_NOT_CONNECTED'
  | 'AUTH_FAILED'
  | 'PROTOCOL_MISMATCH'
  | 'ORIGIN_NOT_ALLOWED'
  | 'RESTRICTED_PAGE'
  | 'NO_AUTHORIZED_TAB'
  | 'AMBIGUOUS_TARGET_TAB'
  | 'TAB_NOT_FOUND'
  | 'TAB_NOT_ACTIVE'
  | 'ELEMENT_NOT_FOUND'
  | 'NO_PINNED_PROBE'
  | 'INJECTION_FAILED'
  | 'EXECUTION_FAILED'
  | 'TIMEOUT';

export type McpRpcMethod =
  | 'list_tabs'
  | 'get_page_state'
  | 'run_inquest'
  | 'get_dossier'
  | 'probe_element'
  | 'capture_viewport'
  | 'focus_target'
  | 'clear_overlay'
  | 'preview_theme'
  | 'restore_theme';

export interface McpRpcError {
  code: McpErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export type McpWireFrame =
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
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number }
  | {
      type: 'request';
      requestId: string;
      method: McpRpcMethod;
      params?: Record<string, unknown>;
      timeoutMs: number;
    }
  | { type: 'response'; requestId: string; ok: true; data: unknown }
  | { type: 'response'; requestId: string; ok: false; error: McpRpcError };
