import type { ComponentSourceHint } from './component-source.ts';
import type { Rect } from './verdict/core.ts';

export const REVIEW_NOTES_SCHEMA_VERSION = 1 as const;

export type ReviewNoteStatus = 'open' | 'resolved';

export interface ReviewNote {
  id: string;
  index: number;
  status: ReviewNoteStatus;
  routeKey: string;
  selector: string;
  elementTag: string;
  textPreview: string | null;
  note: string;
  rect: Rect;
  detached: boolean;
  createdAt: number;
  resolvedAt?: number;
  resolutionNote?: string;
  sourceHint?: ComponentSourceHint;
}

export interface ReviewNotesSummary {
  total: number;
  openCount: number;
  resolvedCount: number;
}

export function createEmptyReviewNotesSummary() {
  return {
    total: 0,
    openCount: 0,
    resolvedCount: 0,
  } satisfies ReviewNotesSummary;
}
