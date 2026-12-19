export interface DesignSpecRef {
  source: 'design-md' | 'tailwind-theme';
  path?: string;
  tokenCount?: number;
}

export type McpPayloadVersion = 1;

export type ComputeBackend = 'ts' | 'wasm';
