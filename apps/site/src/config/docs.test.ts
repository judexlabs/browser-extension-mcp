import { describe, expect, it } from 'vite-plus/test';
import { getHtmlLang, getLocaleFromPath, LOCALES, stripLocalePrefix } from '../i18n/locales.ts';
import { getAlternateUrls, getCanonicalUrl, toDocsPath, toSitePath } from '../i18n/urls.ts';
import {
  ALL_DOC_SLUGS,
  getBreadcrumbs,
  getPagination,
  getSidebarGroups,
  INQUEST_DOCS_CONFIG,
} from './docs.ts';
import {
  ALL_CANONICAL_ROUTES,
  ALL_PRERENDER_ROUTES,
  EN_CANONICAL_ROUTES,
  isValidDocSlug,
  STATIC_PAGE_PATHS,
  ZH_CANONICAL_ROUTES,
} from './routes.ts';
import { SITE_CONFIG } from './site.ts';

describe('inquest site & docs configuration', () => {
  it('defines 21 product-local doc slugs without inquest/ or leading slash prefixes', () => {
    expect(ALL_DOC_SLUGS).toHaveLength(21);
    expect(new Set(ALL_DOC_SLUGS).size).toBe(21);

    for (const slug of ALL_DOC_SLUGS) {
      expect(slug.startsWith('inquest')).toBe(false);
      expect(slug.startsWith('/')).toBe(false);
      expect(isValidDocSlug(slug)).toBe(true);
    }

    expect(isValidDocSlug('inquest/rules')).toBe(false);
    expect(isValidDocSlug('nonexistent')).toBe(false);
    expect(getSidebarGroups()).toHaveLength(5);
    expect(INQUEST_DOCS_CONFIG).toEqual({
      siteUrl: 'https://inquest.judexlabs.com',
      docsBasePath: '/docs',
      locales: LOCALES,
      defaultLocale: 'en',
      staticPaths: ['/'],
    });
  });

  it('generates clean canonical and prerender route lists', () => {
    expect(STATIC_PAGE_PATHS).toEqual(['/']);
    expect(EN_CANONICAL_ROUTES).toHaveLength(22);
    expect(ZH_CANONICAL_ROUTES).toHaveLength(22);
    expect(ALL_CANONICAL_ROUTES).toHaveLength(44);
    expect(new Set(ALL_CANONICAL_ROUTES).size).toBe(44);
    expect(ALL_PRERENDER_ROUTES).toHaveLength(45);
    expect(ALL_PRERENDER_ROUTES.at(-1)).toBe('/404');
  });

  it('builds canonical and alternate URLs on https://inquest.judexlabs.com', () => {
    expect(getCanonicalUrl(toDocsPath('rules/hard-defects', 'en'))).toBe(
      'https://inquest.judexlabs.com/docs/rules/hard-defects',
    );
    expect(getCanonicalUrl(toDocsPath('', 'zh-cn'))).toBe(
      'https://inquest.judexlabs.com/zh-cn/docs',
    );
    expect(getAlternateUrls('/docs/rules/hard-defects')).toEqual({
      en: 'https://inquest.judexlabs.com/docs/rules/hard-defects',
      zhHans: 'https://inquest.judexlabs.com/zh-cn/docs/rules/hard-defects',
      xDefault: 'https://inquest.judexlabs.com/docs/rules/hard-defects',
    });
    expect(toSitePath('/', 'zh-cn')).toBe('/zh-cn');
    expect(getLocaleFromPath('/zh-cn/docs/rules')).toBe('zh-cn');
    expect(getLocaleFromPath('/docs/rules')).toBe('en');
    expect(stripLocalePrefix('/zh-cn/docs/rules/')).toBe('/docs/rules');
    expect(getHtmlLang('en')).toBe('en');
    expect(getHtmlLang('zh-cn')).toBe('zh-CN');
  });

  it('wires SITE_CONFIG cross-domain URLs including hub privacy extension link', () => {
    expect(SITE_CONFIG.siteUrl).toBe('https://inquest.judexlabs.com');
    expect(SITE_CONFIG.orgHomeUrl).toBe('https://judexlabs.com');
    expect(SITE_CONFIG.remandUrl).toBe('https://remand.judexlabs.com');
    expect(SITE_CONFIG.docketUrl).toBe('https://docket.judexlabs.com');
    expect(SITE_CONFIG.rubricUrl).toBe('https://rubric.judexlabs.com');
    expect(SITE_CONFIG.privacyUrl).toBe('https://judexlabs.com/privacy');
    expect(SITE_CONFIG.privacyExtensionUrl).toBe('https://judexlabs.com/privacy/inquest');
    expect(SITE_CONFIG.docsUrl).toBe('https://inquest.judexlabs.com/docs');
    expect(SITE_CONFIG.docsLlmsUrl).toBe('https://inquest.judexlabs.com/llms.txt');
    expect(SITE_CONFIG.docsRulesUrl).toBe('https://inquest.judexlabs.com/docs/rules');
    expect(SITE_CONFIG.docsRuleGroupUrls['hard-defects']).toBe(
      'https://inquest.judexlabs.com/docs/rules/hard-defects',
    );
    expect(SITE_CONFIG.repoUrl).toBe('https://github.com/judexlabs/inquest');
    expect(SITE_CONFIG.githubOrgUrl).toBe('https://github.com/judexlabs');
  });

  it('computes breadcrumbs and pagination cleanly across representative slugs', () => {
    expect(getBreadcrumbs('', 'en')).toEqual([{ label: 'Docs', href: null }]);
    expect(getBreadcrumbs('', 'zh-cn')).toEqual([{ label: '文档', href: null }]);
    expect(getBreadcrumbs('installation', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Installation', href: null },
    ]);
    expect(getBreadcrumbs('workflows/audit', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Core Workflows', href: '/docs/workflows/audit' },
      { label: 'Audit', href: null },
    ]);
    expect(getBreadcrumbs('rules', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Rule Reference', href: null },
    ]);
    expect(getBreadcrumbs('mcp', 'zh-cn')).toEqual([
      { label: '文档', href: '/zh-cn/docs' },
      { label: 'MCP 与 Agent 插件', href: null },
    ]);
    expect(getBreadcrumbs('rules/hard-defects', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Rule Reference', href: '/docs/rules' },
      { label: 'Hard Defects', href: null },
    ]);
    expect(getBreadcrumbs('rules/hard-defects', 'zh-cn')).toEqual([
      { label: '文档', href: '/zh-cn/docs' },
      { label: '规则参考', href: '/zh-cn/docs/rules' },
      { label: '硬性缺陷', href: null },
    ]);
    expect(getBreadcrumbs('security-and-permissions', 'en')).toEqual([
      { label: 'Docs', href: '/docs' },
      { label: 'Security & Permissions', href: null },
    ]);
    expect(getBreadcrumbs('unknown', 'en')).toEqual([]);

    expect(getPagination('', 'en')).toEqual({
      prev: null,
      next: { label: 'Installation', href: '/docs/installation' },
    });
    expect(getPagination('installation', 'en')).toEqual({
      prev: { label: 'Overview', href: '/docs' },
      next: { label: 'Quick Start', href: '/docs/quick-start' },
    });
    expect(getPagination('rules/hard-defects', 'en')).toEqual({
      prev: { label: 'Overview', href: '/docs/rules' },
      next: { label: 'Visual Order', href: '/docs/rules/visual-order' },
    });
    expect(getPagination('security-and-permissions', 'zh-cn')).toEqual({
      prev: { label: '故障排查', href: '/zh-cn/docs/mcp/troubleshooting' },
      next: null,
    });
    expect(getPagination('unknown', 'en')).toEqual({ prev: null, next: null });
  });
});
