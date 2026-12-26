import { getSidebarGroups } from '../config/docs.ts';
import { INQUEST_SITE_DATA } from '../data/site-data.ts';
import type { Locale } from '../i18n/locales.ts';
import { toDocsPath } from '../i18n/urls.ts';

type ProductKey = 'inquest';

type InquestArtifact = 'mcp' | 'extension' | 'liveChrome';

type UpstreamSource = 'inquest-mcp';

type InquestMetric = 'rules' | 'seoGeoChecks' | 'mcpTools' | 'errorCodes';

interface RuleIndexRow {
  id: string;
  groupOrDomain: string;
  meta: string;
  badgeOrAction: string;
  scopeOrLanguages: string;
  href?: string;
}

function toAnchorId(ruleId: string): string {
  return ruleId.replace(/[^a-z0-9-]/gi, '').toLowerCase();
}

function formatInquestSeverity(severity: string): string {
  if (severity === 'veto') {
    return 'Veto';
  }

  if (severity === 'warn') {
    return 'Warn';
  }

  return severity;
}

export function resolveProductVersion(product: ProductKey, artifact?: InquestArtifact): string {
  if (product !== 'inquest') {
    throw new Error(`Unsupported product "${String(product)}".`);
  }

  switch (artifact ?? 'mcp') {
    case 'mcp':
      return INQUEST_SITE_DATA.mcpVersion;
    case 'extension':
      return INQUEST_SITE_DATA.extensionVersion;
    case 'liveChrome': {
      const liveVersion = INQUEST_SITE_DATA.liveChromeVersion;

      if (liveVersion === null) {
        throw new Error(
          `No live Chrome Web Store version is published (status: "${INQUEST_SITE_DATA.chromeStore.status}").`,
        );
      }

      return liveVersion;
    }
    default:
      throw new Error(`Unsupported artifact "${String(artifact)}" for product "inquest".`);
  }
}

export function resolveUpstreamCount(source: UpstreamSource, metric: InquestMetric): number {
  if (source !== 'inquest-mcp') {
    throw new Error(`Unsupported source "${String(source)}".`);
  }

  switch (metric) {
    case 'rules':
      return INQUEST_SITE_DATA.rules.length;
    case 'seoGeoChecks':
      return INQUEST_SITE_DATA.seoGeoChecks.length;
    case 'mcpTools':
      return INQUEST_SITE_DATA.mcpTools.length;
    case 'errorCodes':
      return INQUEST_SITE_DATA.errorCodes.length;
    default:
      throw new Error(`Unsupported metric "${String(metric)}" for source "inquest-mcp".`);
  }
}

export function getRuleIndexHeaders(
  source: UpstreamSource,
  locale: Locale,
): readonly [string, string, string, string, string] {
  if (source !== 'inquest-mcp') {
    throw new Error(`Unsupported source "${String(source)}".`);
  }

  return locale === 'zh-cn'
    ? ['规则 ID', '分组', '类别', '严重级别', '作用域']
    : ['Rule ID', 'Group', 'Category', 'Severity', 'Scope'];
}

export function renderRuleIndexRows(
  source: UpstreamSource,
  locale: Locale,
): ReadonlyArray<RuleIndexRow> {
  if (source !== 'inquest-mcp') {
    throw new Error(`Unsupported source "${String(source)}".`);
  }

  const inquestSlugs = new Set<string>(
    getSidebarGroups().flatMap((group) => group.items.map((item) => item.slug)),
  );

  return INQUEST_SITE_DATA.rules.map((rule) => {
    const targetSlug = `rules/${rule.group}`;

    const row: RuleIndexRow = {
      id: rule.id,
      groupOrDomain: rule.group,
      meta: rule.category,
      badgeOrAction: formatInquestSeverity(rule.defaultSeverity),
      scopeOrLanguages: rule.scope,
    };

    if (inquestSlugs.has(targetSlug)) {
      row.href = `${toDocsPath(targetSlug, locale)}#${toAnchorId(rule.id)}`;
    }

    return row;
  });
}

export function renderRuleIndexMarkdown(source: UpstreamSource, locale: Locale): string {
  const headers = getRuleIndexHeaders(source, locale);
  const rows = renderRuleIndexRows(source, locale);

  const lines = [
    `| ${headers.join(' | ')} |`,
    '| --- | --- | --- | --- | --- |',
    ...rows.map((row) => {
      const idCell = row.href ? `[\`${row.id}\`](${row.href})` : `\`${row.id}\``;

      return `| ${idCell} | \`${row.groupOrDomain}\` | \`${row.meta}\` | \`${row.badgeOrAction}\` | \`${row.scopeOrLanguages}\` |`;
    }),
  ];

  return lines.join('\n');
}
