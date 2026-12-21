export const DESIGN_SPEC_SCHEMA_VERSION = 1 as const;

export const FORBIDDEN_PATTERN_IDS = [
  'gradient-text',
  'heavy-backdrop-blur',
  'native-select',
  'three-col-icon-cards',
  'inline-hardcoded-style',
  'drop-shadow-glow',
] as const;

export type ForbiddenPatternId = (typeof FORBIDDEN_PATTERN_IDS)[number];

export interface DesignSpec {
  schemaVersion: typeof DESIGN_SPEC_SCHEMA_VERSION;
  name: string;
  source: 'design-md' | 'tailwind-theme' | 'page-baseline' | 'manual-json';
  path?: string;
  colors?: {
    allowed?: string[];
    light?: string[];
    dark?: string[];
    oklchTolerance?: number;
  };
  typography?: {
    allowedFonts: string[];
    allowedSizesPx?: number[];
    bodySizeRangePx?: { min: number; max: number };
  };
  radii?: {
    allowedPx: number[];
  };
  forbidden?: ForbiddenPatternId[];
  notes?: string[];
}

export interface DesignSpecSummary {
  origin: string;
  name: string;
  source: DesignSpec['source'];
  path?: string;
  tokenCount: number;
  forbiddenCount: number;
  updatedAt: number;
}

export interface DesignSpecEntry {
  origin: string;
  spec: DesignSpec;
  summary: DesignSpecSummary;
  updatedAt: number;
}
