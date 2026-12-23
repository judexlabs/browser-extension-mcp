import type { ComponentSourceHint } from '../component-source.ts';
import type { SeoGeoCheckId, SeoGeoCheckResult, SeoGeoScoreCap } from './check-types.ts';
import type {
  SEO_GEO_SCHEMA_VERSION,
  SeoGeoCheckStatus,
  SeoGeoEnvironmentMode,
  SeoGeoResolvedEnvironment,
} from './ids.ts';
import type {
  SeoGeoCrawlerMatrix,
  SeoGeoDimensionScore,
  SeoGeoDiscoveryFileStatus,
  SeoGeoSsrParity,
} from './signals.ts';

export interface SeoGeoJsonLdBlock {
  index: number;
  validJson: boolean;
  contextOk: boolean;
  types: string[];
  missingRequired: string[];
  hasRelativeUrls: boolean;
  inRawHtml: boolean;
  selector: string;
  sourceHint?: ComponentSourceHint;
  error?: string;
}

export interface SeoGeoCitabilitySignals {
  mainTextUnits: number;
  hasSemanticLandmark: boolean;
  leadAnswerCandidate: boolean;
  leadAnswerUnits: number;
  listCount: number;
  tableCount: number;
  faqDetected: boolean;
  numericFactCount: number;
  externalRefCount: number;
  imageCount: number;
  missingAltCount: number;
  weakAnchorCount: number;
  hasAuthor: boolean;
  hasPublishedDate: boolean;
  hasModifiedDate: boolean;
  hasSameAs: boolean;
  hasBreadcrumb: boolean;
}

export interface SeoGeoDiffEntry {
  checkId: SeoGeoCheckId;
  previousStatus: SeoGeoCheckStatus;
  currentStatus: SeoGeoCheckStatus;
}

export interface SeoGeoDiff {
  baselineTimestamp: number;
  resolvedEnvironment: SeoGeoResolvedEnvironment;
  seoScoreDelta: number | null;
  geoScoreDelta: number | null;
  comparedCheckCount: number;
  skippedCheckCount: number;
  networkProbesChanged: boolean;
  fixed: SeoGeoDiffEntry[];
  persisted: SeoGeoDiffEntry[];
  regressed: SeoGeoDiffEntry[];
}

export interface SeoGeoReport {
  schemaVersion: typeof SEO_GEO_SCHEMA_VERSION;
  url: string;
  routeKey: string;
  title: string;
  timestamp: number;
  durationMs: number;
  requestedEnvironment: SeoGeoEnvironmentMode;
  resolvedEnvironment: SeoGeoResolvedEnvironment;
  networkProbesEnabled: boolean;
  scores: {
    seo: number;
    geo: number;
    capsApplied: SeoGeoScoreCap[];
    byDimension: SeoGeoDimensionScore[];
  };
  summary: {
    passCount: number;
    warnCount: number;
    failCount: number;
    infoCount: number;
    skippedCount: number;
  };
  checks: SeoGeoCheckResult[];
  ssrParity: SeoGeoSsrParity;
  crawlerMatrix: SeoGeoCrawlerMatrix | null;
  discoveryFiles: SeoGeoDiscoveryFileStatus[];
  jsonLdBlocks: SeoGeoJsonLdBlock[];
  citability: SeoGeoCitabilitySignals;
  diff?: SeoGeoDiff;
}

export interface SeoGeoReportSummary {
  url: string;
  routeKey: string;
  timestamp: number;
  resolvedEnvironment: SeoGeoResolvedEnvironment;
  networkProbesEnabled: boolean;
  seoScore: number;
  geoScore: number;
  failCount: number;
  warnCount: number;
  hasAiAdvice: boolean;
}
