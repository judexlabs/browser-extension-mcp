export interface DesignSpecRef {
  source: 'design-md' | 'tailwind-theme' | 'page-baseline' | 'manual-json';
  path?: string;
  tokenCount?: number;
}

export type McpPayloadVersion = 1;

export type ComputeBackend = 'ts' | 'wasm';
