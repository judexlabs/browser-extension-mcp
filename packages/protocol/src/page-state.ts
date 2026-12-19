import {
  createIdleAiCritiqueStatus,
  type AiCritiqueResult,
  type AiCritiqueStatus,
} from './ai-critique.ts';
import type { PageDossier } from './dossier.ts';
import { createIdleProbeState, type ProbeState } from './probe.ts';
import { createIdleThemePreviewState, type ThemePreviewState } from './theme-patch.ts';
import type { Verdict } from './verdict.ts';

export * from './ai-critique.ts';

export * from './dossier.ts';

export interface ToolbarState {
  visible: boolean;
  collapsed: boolean;
}

export interface PageJudgeState {
  probe: ProbeState;
  verdict: Verdict | null;
  dossier: PageDossier | null;
  overlayActive: boolean;
  toolbar: ToolbarState;
  themePreview: ThemePreviewState;
  aiCritique: AiCritiqueResult | null;
  aiStatus: AiCritiqueStatus;
}

export function createIdleToolbarState() {
  return {
    visible: false,
    collapsed: false,
  } satisfies ToolbarState;
}

export function createIdlePageJudgeState() {
  return {
    probe: createIdleProbeState(),
    verdict: null,
    dossier: null,
    overlayActive: false,
    toolbar: createIdleToolbarState(),
    themePreview: createIdleThemePreviewState(),
    aiCritique: null,
    aiStatus: createIdleAiCritiqueStatus(),
  } satisfies PageJudgeState;
}
