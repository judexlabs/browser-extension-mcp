export const AI_CRITIQUE_SCHEMA_VERSION = 1 as const;

export const ALL_AI_PROVIDERS = ['openai-compatible'] as const;

export type AiProviderKind = (typeof ALL_AI_PROVIDERS)[number];

export type AiCritiqueErrorCode =
  | 'NOT_CONFIGURED'
  | 'AUTH_FAILED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'CANCELLED';

export interface AiConfigSummary {
  configured: boolean;
  enabled: boolean;
  provider: AiProviderKind;
  model: string;
  endpointHost: string;
  includeScreenshot: boolean;
}

export interface AiConnectionTestResult {
  latencyMs: number;
  provider: AiProviderKind;
  model: string;
}
