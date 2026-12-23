import type { MCP_BRIDGE_PROTOCOL_VERSION } from './constants.ts';

export const MCP_CAPABILITIES = [
  'design-spec',
  'review-notes',
  'verdict-diff',
  'shadow-dom',
  'seo-geo',
] as const;

export type McpCapability = (typeof MCP_CAPABILITIES)[number];

export type McpErrorCode =
  | 'EXTENSION_NOT_CONNECTED'
  | 'AUTH_FAILED'
  | 'PAIRING_LOCKED'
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
  | 'restore_theme'
  | 'get_design_spec'
  | 'set_design_spec'
  | 'get_review_notes'
  | 'resolve_review_notes'
  | 'run_seo_geo'
  | 'get_seo_geo_report';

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
      capabilities?: string[];
    }
  | {
      type: 'auth_ok';
      protocolVersion: typeof MCP_BRIDGE_PROTOCOL_VERSION;
      hubId: string;
      extensionConnected: boolean;
      capabilities?: string[];
    }
  | { type: 'auth_error'; code: 'AUTH_FAILED' | 'PROTOCOL_MISMATCH'; message: string }
  | {
      type: 'pair';
      protocolVersion: typeof MCP_BRIDGE_PROTOCOL_VERSION;
      clientVersion?: string;
      capabilities?: string[];
    }
  | {
      type: 'pair_ok';
      protocolVersion: typeof MCP_BRIDGE_PROTOCOL_VERSION;
      token: string;
      hubId: string;
      extensionConnected: boolean;
      capabilities?: string[];
    }
  | { type: 'pair_error'; code: 'PAIRING_LOCKED' | 'PROTOCOL_MISMATCH'; message: string }
  | { type: 'unpair' }
  | { type: 'unpair_ok' }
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
