import type { PaletteRole } from '../dossier/palette.ts';
import type { ElementDistance } from '../probe/distance.ts';
import type { ElementProbe } from '../probe/element.ts';
import type { ThemePreviewState } from '../theme-patch.ts';
import type { ViewportSnapshot } from '../verdict.ts';

export interface McpTabSummary {
  tabId: number;
  windowId: number;
  url: string;
  title: string;
  active: boolean;
  origin: string;
  source: 'localhost' | 'allowlist';
}

export interface McpResolvedTab {
  tabId: number;
  url: string;
  title: string;
  active: boolean;
}

export interface PartialThemePatchInput {
  id?: string;
  name: string;
  targetMode: 'light' | 'dark';
  rationale: string;
  roles: Partial<Record<PaletteRole, string>>;
  tokenOverrides?: Record<string, string>;
}

export interface ElementProbeRpcResult {
  probe: ElementProbe;
  distance?: ElementDistance | null;
  highlighted: boolean;
}

export interface ThemePreviewRpcResult {
  state: ThemePreviewState;
  css: string | null;
}

export interface McpCaptureViewportResult {
  imageBase64: string;
  mimeType: 'image/jpeg';
  viewport: ViewportSnapshot;
  includeOverlays: boolean;
  resolvedTab: McpResolvedTab;
}
