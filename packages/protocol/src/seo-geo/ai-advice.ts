import type { AiProviderKind } from '../ai-critique/provider.ts';
import type { Locale } from '../constants.ts';
import type {
  SEO_GEO_AI_SCHEMA_VERSION,
  SeoGeoAiErrorCode,
  SeoGeoAiRecommendation,
  SeoGeoAiRewriteDrafts,
} from './ai-types.ts';

export * from './ai-types.ts';

export interface SeoGeoAiAdvice {
  schemaVersion: typeof SEO_GEO_AI_SCHEMA_VERSION;
  routeKey: string;
  timestamp: number;
  durationMs: number;
  locale: Locale;
  provider: AiProviderKind;
  model: string;
  inferredQueries: string[];
  citabilityAssessment: {
    level: 'strong' | 'moderate' | 'weak';
    summary: string;
  };
  recommendations: SeoGeoAiRecommendation[];
  drafts: SeoGeoAiRewriteDrafts;
}

export type SeoGeoAiStatus =
  | { state: 'idle' }
  | { state: 'running'; startedAt: number; model: string; provider: AiProviderKind }
  | {
      state: 'streaming';
      startedAt: number;
      model: string;
      provider: AiProviderKind;
      partial?: Partial<SeoGeoAiAdvice>;
    }
  | { state: 'error'; code: SeoGeoAiErrorCode; message: string };

export function createIdleSeoGeoAiStatus() {
  return {
    state: 'idle',
  } satisfies SeoGeoAiStatus;
}
