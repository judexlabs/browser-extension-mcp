export const MCP_ERROR_CODES = [
  'EXTENSION_NOT_CONNECTED',
  'AUTH_FAILED',
  'PAIRING_LOCKED',
  'PROTOCOL_MISMATCH',
  'ORIGIN_NOT_ALLOWED',
  'RESTRICTED_PAGE',
  'NO_AUTHORIZED_TAB',
  'AMBIGUOUS_TARGET_TAB',
  'TAB_NOT_FOUND',
  'TAB_NOT_ACTIVE',
  'ELEMENT_NOT_FOUND',
  'NO_PINNED_PROBE',
  'INJECTION_FAILED',
  'EXECUTION_FAILED',
  'TIMEOUT',
  'PRO_REQUIRED',
] as const;

export type McpErrorCode = (typeof MCP_ERROR_CODES)[number];

export type ProRequiredReason = 'sign_in_for_trial' | 'trial_expired' | 'upgrade_required';

export interface ProRequiredErrorDetails {
  feature: 'seoGeo' | 'designSpec' | 'reviewNotes' | 'byokAi';
  reason: ProRequiredReason;
  upgradeUrl: string;
}

export interface McpRpcError {
  code: McpErrorCode;
  message: string;
  details?: Record<string, unknown>;
}
