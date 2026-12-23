import {
  formatSeoGeoAiAdviceMarkdown,
  formatSeoGeoReportMarkdown,
  type SeoGeoGetReportRpcResult,
  type SeoGeoRunRpcResult,
} from '@judexlabs/inquest-protocol';
import { formatTabHeader } from './formatters-design-review.ts';

export function formatSeoGeoRunMarkdown(result: SeoGeoRunRpcResult) {
  return [
    formatTabHeader(result.resolvedTab),
    formatSeoGeoReportMarkdown(result.report, result.aiAdvice),
  ].join('\n\n');
}

export function formatSeoGeoGetReportMarkdown(result: SeoGeoGetReportRpcResult) {
  const sections = [formatTabHeader(result.resolvedTab)];

  if (result.report === null) {
    sections.push(
      '## SEO / GEO Audit\n- No cached SEO/GEO report is available for this tab. Call `inquest_run_seo_geo` first to run an audit.',
    );

    if (result.aiAdvice !== undefined && result.aiAdvice !== null) {
      sections.push(formatSeoGeoAiAdviceMarkdown(result.aiAdvice));
    }

    return sections.join('\n\n');
  }

  sections.push(formatSeoGeoReportMarkdown(result.report, result.aiAdvice));

  return sections.join('\n\n');
}
