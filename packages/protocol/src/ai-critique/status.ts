import type { PageDossier } from '../dossier.ts';
import type { Severity } from '../rules.ts';
import type { ThemePatch } from '../theme-patch.ts';
import type { CritiqueItem, DimensionAssessment } from './critique.ts';
import type { AiCritiqueErrorCode, AiProviderKind } from './provider.ts';

export interface PartialAiCritique {
  scenario?: {
    pageType?: string;
    inferredAudience?: string;
    visualTone?: string;
  };
  color?: {
    assessment?: DimensionAssessment;
    summary?: string;
    items?: CritiqueItem[];
    recommendedThemes?: ThemePatch[];
  };
  layout?: {
    assessment?: DimensionAssessment;
    summary?: string;
    items?: CritiqueItem[];
  };
  interaction?: {
    assessment?: DimensionAssessment;
    summary?: string;
    items?: CritiqueItem[];
  };
}

export type AiCritiqueStatus =
  | { state: 'idle' }
  | { state: 'running'; startedAt: number; model: string; provider: AiProviderKind }
  | {
      state: 'streaming';
      startedAt: number;
      model: string;
      provider: AiProviderKind;
      partial?: PartialAiCritique;
    }
  | { state: 'error'; code: AiCritiqueErrorCode; message: string };

export function createIdleAiCritiqueStatus() {
  return {
    state: 'idle',
  } satisfies AiCritiqueStatus;
}

export interface DossierCaptureFinding {
  ruleId: string;
  severity: Severity;
  selector: string;
  message: string;
}

export interface DossierCapturePayload {
  routeKey: string;
  url: string;
  dossier: PageDossier;
  findings: DossierCaptureFinding[];
}
