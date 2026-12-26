import type { Locale } from '@/i18n/locales';

export interface DocsDictionary {
  readonly mobileHeaderTitle: string;
  readonly openNavigation: string;
  readonly closeNavigation: string;
  readonly sidebarLabel: string;
  readonly breadcrumbsLabel: string;
  readonly githubLabel: string;
  readonly homeLabel: string;
  readonly portalLabel: string;
  readonly editOnGitHub: string;
  readonly search: {
    readonly title: string;
    readonly placeholder: string;
    readonly closeLabel: string;
    readonly emptyPrompt: string;
    readonly loading: string;
    readonly noResults: string;
    readonly devUnavailable: string;
    readonly keyboardHints: {
      readonly navigate: string;
      readonly select: string;
      readonly close: string;
    };
  };
  readonly toc: {
    readonly title: string;
  };
  readonly pagination: {
    readonly navLabel: string;
    readonly previous: string;
    readonly next: string;
  };
}

const DOCS_DICTIONARY: Readonly<Record<Locale, DocsDictionary>> = {
  en: {
    mobileHeaderTitle: 'Inquest Docs',
    openNavigation: 'Open navigation',
    closeNavigation: 'Close navigation',
    sidebarLabel: 'Documentation navigation',
    breadcrumbsLabel: 'Breadcrumb',
    githubLabel: 'GitHub',
    homeLabel: 'Inquest Home',
    portalLabel: 'Judex Labs',
    editOnGitHub: 'Edit this page on GitHub',
    search: {
      title: 'Search documentation',
      placeholder: 'Search rules, workflows, MCP tools…',
      closeLabel: 'Close search',
      emptyPrompt: 'Type to search Inquest rules, workflows, and MCP tools.',
      loading: 'Searching…',
      noResults: 'No matching documentation pages found.',
      devUnavailable: 'Search index is unavailable in this environment.',
      keyboardHints: {
        navigate: 'Navigate',
        select: 'Open',
        close: 'Close',
      },
    },
    toc: {
      title: 'On this page',
    },
    pagination: {
      navLabel: 'Pagination',
      previous: 'Previous',
      next: 'Next',
    },
  },
  'zh-cn': {
    mobileHeaderTitle: 'Inquest 文档',
    openNavigation: '打开导航',
    closeNavigation: '关闭导航',
    sidebarLabel: '文档导航',
    breadcrumbsLabel: '面包屑导航',
    githubLabel: 'GitHub',
    homeLabel: 'Inquest 首页',
    portalLabel: 'Judex Labs',
    editOnGitHub: '在 GitHub 上编辑此页',
    search: {
      title: '搜索文档',
      placeholder: '搜索规则、工作流、MCP 工具…',
      closeLabel: '关闭搜索',
      emptyPrompt: '输入关键词以搜索 Inquest 规则、工作流与 MCP 工具。',
      loading: '正在搜索…',
      noResults: '未找到匹配的文档页面。',
      devUnavailable: '当前环境暂无可用搜索索引。',
      keyboardHints: {
        navigate: '选择',
        select: '打开',
        close: '关闭',
      },
    },
    toc: {
      title: '本页目录',
    },
    pagination: {
      navLabel: '分页导航',
      previous: '上一篇',
      next: '下一篇',
    },
  },
};

export function getDocsDictionary(locale: Locale): DocsDictionary {
  return DOCS_DICTIONARY[locale];
}
