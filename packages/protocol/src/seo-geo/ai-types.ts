import type { SeoGeoCheckId } from './check-types.ts';

export const SEO_GEO_AI_SCHEMA_VERSION = 1 as const;

export type SeoGeoAiErrorCode =
  | 'NOT_CONFIGURED'
  | 'AUTH_FAILED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'CANCELLED';

export interface SeoGeoAiRecommendation {
  id: string;
  target: 'seo' | 'geo' | 'both';
  impact: 'high' | 'medium' | 'low';
  title: string;
  rationale: string;
  suggestion: string;
  relatedCheckIds: SeoGeoCheckId[];
  anchorSelector?: string;
  anchorValid?: boolean;
}

export interface SeoGeoAiFaqDraft {
  question: string;
  answer: string;
}

export interface SeoGeoAiRewriteDrafts {
  titleSuggestion?: string;
  descriptionSuggestion?: string;
  directAnswerLead?: string;
  faqDrafts?: SeoGeoAiFaqDraft[];
  jsonLdSuggestion?: string;
  jsonLdValid?: boolean;
}
