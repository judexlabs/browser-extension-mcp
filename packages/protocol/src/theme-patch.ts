import type { PaletteRole } from './dossier/palette.ts';

export const THEME_PATCH_SCHEMA_VERSION = 1 as const;

export type ThemePatchSource = 'local-fix' | 'local-preset' | 'ai-recommended' | 'mcp-agent';

export interface ThemePatch {
  schemaVersion: typeof THEME_PATCH_SCHEMA_VERSION;
  id: string;
  name: string;
  source: ThemePatchSource;
  targetMode: 'light' | 'dark';
  rationale: string;
  roles: Record<PaletteRole, string>;
  tokenOverrides?: Record<string, string>;
  wcagAdjusted?: boolean;
  wcagNotes?: string[];
}

export interface ThemeTrackSummary {
  matchedRootTokens: number;
  mappedFallbackElements: number;
}

export interface ThemePreviewState {
  active: boolean;
  comparingOriginal: boolean;
  activePatch: ThemePatch | null;
  availablePatches: ThemePatch[];
  trackSummary?: ThemeTrackSummary;
}

export function createIdleThemePreviewState() {
  return {
    active: false,
    comparingOriginal: false,
    activePatch: null,
    availablePatches: [],
  } satisfies ThemePreviewState;
}
