import type { Locale } from '../constants.ts';
import type { ThemePatch } from '../theme-patch.ts';
import type { AI_CRITIQUE_SCHEMA_VERSION, AiProviderKind } from './provider.ts';

export type CritiqueDimension = 'color' | 'layout' | 'hierarchy' | 'interaction';

export type DimensionAssessment = 'good' | 'needs-improvement' | 'mismatch';

export type CritiqueImpact = 'high' | 'medium' | 'low';

export interface CritiqueItem {
  id: string;
  dimension: CritiqueDimension;
  impact: CritiqueImpact;
  pattern?: string;
  title: string;
  rationale: string;
  suggestion: string;
  anchorSelector?: string;
  anchorValid?: boolean;
  evidenceRefs?: string[];
}

export interface DimensionCritiqueSection {
  assessment: DimensionAssessment;
  summary: string;
  items: CritiqueItem[];
}

export interface AiCritiqueResult {
  schemaVersion: typeof AI_CRITIQUE_SCHEMA_VERSION;
  timestamp: number;
  durationMs: number;
  locale: Locale;
  provider: AiProviderKind;
  model: string;
  usedScreenshot: boolean;
  scenario: {
    pageType: string;
    inferredAudience: string;
    visualTone: string;
  };
  color: DimensionCritiqueSection & {
    recommendedThemes: ThemePatch[];
  };
  layout: DimensionCritiqueSection;
  interaction: DimensionCritiqueSection;
}
