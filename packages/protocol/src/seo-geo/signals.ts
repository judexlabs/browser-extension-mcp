import type { SeoGeoDimension } from './ids.ts';

export interface SeoGeoDimensionScore {
  dimension: SeoGeoDimension;
  seoScore: number | null;
  geoScore: number | null;
  passCount: number;
  warnCount: number;
  failCount: number;
  infoCount: number;
  skippedCount: number;
}

export interface SeoGeoSsrParity {
  available: boolean;
  rawStatus: number | null;
  rawTextUnits: number;
  domTextUnits: number;
  retentionRatio: number | null;
  rawHasH1: boolean;
  domHasH1: boolean;
  h1Matches: boolean | null;
  rawHasTitle: boolean;
  rawHasDescription: boolean;
  rawHasCanonical: boolean;
  rawJsonLdCount: number;
  domJsonLdCount: number;
  truncatedHtml: boolean;
}

export type SeoGeoBotTier = 'search-citation' | 'training';

export interface SeoGeoBotVerdict {
  bot: string;
  tier: SeoGeoBotTier;
  allowed: boolean;
  matchedRule: string | null;
  matchedGroup: string | null;
}

export interface SeoGeoCrawlerMatrix {
  robotsFound: boolean;
  robotsUrl: string;
  robotsStatus: number | null;
  isSpaHtmlFallback: boolean;
  declaredSitemaps: string[];
  bots: SeoGeoBotVerdict[];
}

export interface SeoGeoDiscoveryFileStatus {
  kind: 'sitemap' | 'llms-txt' | 'llms-full-txt';
  url: string;
  found: boolean;
  status: number | null;
  contentType: string | null;
  bytesRead: number;
  truncated: boolean;
  isSpaHtmlFallback: boolean;
  itemCount?: number;
  error?: string;
}
