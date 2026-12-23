import type { DesignSpec, DesignSpecSummary } from '../design-spec.ts';
import type { ReviewNote, ReviewNotesSummary } from '../review-notes.ts';

export * from './seo-geo-payloads.ts';

export interface DesignSpecRpcResult {
  origin: string;
  spec: DesignSpec | null;
  summary: DesignSpecSummary | null;
  warnings?: string[];
}

export interface ReviewNotesRpcResult {
  routeKey: string;
  notes: ReviewNote[];
  summary: ReviewNotesSummary;
}
