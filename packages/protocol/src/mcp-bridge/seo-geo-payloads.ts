import type { SeoGeoAiAdvice, SeoGeoReport } from '../seo-geo/index.ts';
import type { McpResolvedTab } from './payloads.ts';

export interface SeoGeoRunRpcResult {
  report: SeoGeoReport;
  aiAdvice?: SeoGeoAiAdvice | null;
  resolvedTab: McpResolvedTab;
}

export interface SeoGeoGetReportRpcResult {
  report: SeoGeoReport | null;
  aiAdvice?: SeoGeoAiAdvice | null;
  resolvedTab: McpResolvedTab;
}
