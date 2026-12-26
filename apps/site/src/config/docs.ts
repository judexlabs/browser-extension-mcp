import { LOCALES, type Locale } from '../i18n/locales.ts';
import { toDocsPath } from '../i18n/urls.ts';
import { SITE_CONFIG } from './site.ts';

interface SidebarItem {
  readonly slug: string;
  readonly label: Record<Locale, string>;
}

export interface SidebarGroup {
  readonly id: string;
  readonly label: Record<Locale, string>;
  readonly items: readonly SidebarItem[];
}

export const INQUEST_DOCS_CONFIG = {
  siteUrl: SITE_CONFIG.siteUrl,
  docsBasePath: '/docs',
  locales: LOCALES,
  defaultLocale: 'en' as Locale,
  staticPaths: ['/'] as const,
} as const;

const SIDEBAR_GROUPS: readonly SidebarGroup[] = [
  {
    id: 'getting-started',
    label: { en: 'Getting Started', 'zh-cn': '快速入门' },
    items: [
      { slug: '', label: { en: 'Overview', 'zh-cn': '概览' } },
      { slug: 'installation', label: { en: 'Installation', 'zh-cn': '安装' } },
      { slug: 'quick-start', label: { en: 'Quick Start', 'zh-cn': '快速开始' } },
    ],
  },
  {
    id: 'workflows',
    label: { en: 'Core Workflows', 'zh-cn': '核心工作流' },
    items: [
      { slug: 'workflows/audit', label: { en: 'Audit', 'zh-cn': '审计' } },
      {
        slug: 'workflows/element-probe',
        label: { en: 'Element Probe', 'zh-cn': 'Element Probe' },
      },
      {
        slug: 'workflows/theme-sandbox',
        label: { en: 'Theme Sandbox', 'zh-cn': 'Theme Sandbox' },
      },
      { slug: 'workflows/ai-critique', label: { en: 'AI Critique', 'zh-cn': 'AI 评审' } },
      { slug: 'workflows/seo-geo', label: { en: 'SEO / GEO Audit', 'zh-cn': 'SEO / GEO 审计' } },
    ],
  },
  {
    id: 'rules',
    label: { en: 'Rule Reference', 'zh-cn': '规则参考' },
    items: [
      { slug: 'rules', label: { en: 'Overview', 'zh-cn': '概览' } },
      { slug: 'rules/hard-defects', label: { en: 'Hard Defects', 'zh-cn': '硬性缺陷' } },
      { slug: 'rules/visual-order', label: { en: 'Visual Order', 'zh-cn': '视觉秩序' } },
      { slug: 'rules/interaction-craft', label: { en: 'Interaction Craft', 'zh-cn': '交互工艺' } },
      { slug: 'rules/design-drift', label: { en: 'Design Drift', 'zh-cn': '设计漂移' } },
      { slug: 'rules/slop', label: { en: 'Slop Signals', 'zh-cn': '低质模板信号' } },
    ],
  },
  {
    id: 'mcp',
    label: { en: 'MCP & Agent Plugins', 'zh-cn': 'MCP 与 Agent 插件' },
    items: [
      { slug: 'mcp', label: { en: 'Overview', 'zh-cn': '概览' } },
      { slug: 'mcp/installation', label: { en: 'Installation', 'zh-cn': '安装' } },
      { slug: 'mcp/pairing', label: { en: 'Bridge Pairing', 'zh-cn': 'Bridge 配对' } },
      { slug: 'mcp/tools', label: { en: 'Tools Reference', 'zh-cn': '工具参考' } },
      { slug: 'mcp/workflows', label: { en: 'Workflows', 'zh-cn': '工作流' } },
      { slug: 'mcp/troubleshooting', label: { en: 'Troubleshooting', 'zh-cn': '故障排查' } },
    ],
  },
  {
    id: 'security',
    label: { en: 'Security & Permissions', 'zh-cn': '安全与权限' },
    items: [
      {
        slug: 'security-and-permissions',
        label: { en: 'Security & Permissions', 'zh-cn': '安全与权限' },
      },
    ],
  },
] as const;

const FLAT_SIDEBAR_ITEMS = SIDEBAR_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ group, item })),
);

export const ALL_DOC_SLUGS: readonly string[] = FLAT_SIDEBAR_ITEMS.map(({ item }) => item.slug);

export function getSidebarGroups(): readonly SidebarGroup[] {
  return SIDEBAR_GROUPS;
}

export function getBreadcrumbs(
  slug: string,
  locale: Locale,
): Array<{ label: string; href: string | null }> {
  const entry = FLAT_SIDEBAR_ITEMS.find(({ item }) => item.slug === slug);

  if (entry === undefined) {
    return [];
  }

  const docsLabel = locale === 'en' ? 'Docs' : '文档';

  if (slug === '') {
    return [{ label: docsLabel, href: null }];
  }

  const docsRoot = {
    label: docsLabel,
    href: toDocsPath('', locale),
  };

  const firstItem = entry.group.items[0];
  const isSingleItemSelfGroup =
    entry.group.items.length === 1 && entry.group.label[locale] === entry.item.label[locale];
  const isRootGroup = firstItem?.slug === '';

  if (isSingleItemSelfGroup || isRootGroup) {
    return [docsRoot, { label: entry.item.label[locale], href: null }];
  }

  const isOverviewIndex = firstItem?.label.en === 'Overview';

  if (isOverviewIndex && firstItem.slug === slug) {
    return [docsRoot, { label: entry.group.label[locale], href: null }];
  }

  return [
    docsRoot,
    {
      label: entry.group.label[locale],
      href: toDocsPath(firstItem?.slug ?? '', locale),
    },
    { label: entry.item.label[locale], href: null },
  ];
}

export function getPagination(
  slug: string,
  locale: Locale,
): {
  prev: { label: string; href: string } | null;
  next: { label: string; href: string } | null;
} {
  const index = FLAT_SIDEBAR_ITEMS.findIndex(({ item }) => item.slug === slug);

  if (index === -1) {
    return { prev: null, next: null };
  }

  const prevEntry = index > 0 ? FLAT_SIDEBAR_ITEMS[index - 1] : undefined;
  const nextEntry =
    index < FLAT_SIDEBAR_ITEMS.length - 1 ? FLAT_SIDEBAR_ITEMS[index + 1] : undefined;

  return {
    prev:
      prevEntry === undefined
        ? null
        : { label: prevEntry.item.label[locale], href: toDocsPath(prevEntry.item.slug, locale) },
    next:
      nextEntry === undefined
        ? null
        : { label: nextEntry.item.label[locale], href: toDocsPath(nextEntry.item.slug, locale) },
  };
}
