import type { ComponentSourceHint } from '../component-source.ts';
import type { SeoGeoCheckStatus, SeoGeoCheckTarget, SeoGeoDimension } from './ids.ts';

export type SeoGeoPriority = 'P0' | 'P1' | 'P2';

export type SeoGeoEvidenceValue = string | number | boolean;

export type SeoGeoCheckId =
  | 'crawl/http-status-and-headers'
  | 'crawl/indexability'
  | 'crawl/ssr-content-parity'
  | 'crawl/canonical-consistency'
  | 'crawl/hreflang-and-sitemap'
  | 'ai/crawler-policy'
  | 'ai/llms-txt'
  | 'ai/raw-html-meta-exposure'
  | 'meta/title'
  | 'meta/description'
  | 'meta/document-basics'
  | 'meta/social-cards'
  | 'schema/json-ld-validity'
  | 'schema/entity-and-authorship'
  | 'content/heading-hierarchy'
  | 'content/extractability'
  | 'content/media-and-links';

export interface SeoGeoScoreCap {
  target: SeoGeoCheckTarget;
  checkId: SeoGeoCheckId;
  maxScore: number;
  reasonCode: string;
}

export interface SeoGeoCheckIssue {
  code: string;
  severity: 'fail' | 'warn' | 'info';
  message: string;
  params?: Record<string, SeoGeoEvidenceValue>;
  selector?: string;
  sourceHint?: ComponentSourceHint;
}

export interface SeoGeoCheckResult {
  id: SeoGeoCheckId;
  dimension: SeoGeoDimension;
  targets: readonly SeoGeoCheckTarget[];
  status: SeoGeoCheckStatus;
  targetStatuses?: Partial<Record<SeoGeoCheckTarget, SeoGeoCheckStatus>>;
  priority: SeoGeoPriority;
  summary: string;
  evidence: Record<string, SeoGeoEvidenceValue>;
  fixHint?: string;
  issues: SeoGeoCheckIssue[];
  skipReason?: string;
}
