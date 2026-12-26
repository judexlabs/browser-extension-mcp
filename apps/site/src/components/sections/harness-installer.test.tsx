import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { InquestPage } from '@/components/pages/inquest-page';
import { SITE_CONFIG } from '@/config/site';
import { HARNESS_INSTALL_TABS, UNIVERSAL_INSTALL_PROMPT } from '@/data/harness-install';
import { getRuleItems } from '@/data/rules';
import { INQUEST_DICTIONARY } from '@/i18n/dictionaries/inquest';
import { buildInquestSoftwareApplicationJsonLd } from '@/lib/product-jsonld';
import { getRuleGroups } from '@/lib/rule-groups';
import { routeTree } from '@/routeTree.gen';
import { HarnessInstaller } from './harness-installer';
import { RulesOverview } from './rules-overview';

afterEach(() => {
  cleanup();
});

function collectShapeKeys(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') {
    return [prefix];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collectShapeKeys(item, `${prefix}[${index}]`));
  }

  if (value !== null && typeof value === 'object') {
    return Object.entries(value)
      .toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .flatMap(([key, child]) => collectShapeKeys(child, prefix ? `${prefix}.${key}` : key));
  }

  return [prefix];
}

function assertZhInternalLinksPrefixed(container: HTMLElement) {
  const hrefs = Array.from(container.querySelectorAll('a')).map(
    (anchor) => anchor.getAttribute('href') ?? '',
  );

  expect(hrefs.length).toBeGreaterThan(0);
  expect(
    hrefs.filter((href) => href === '#' || href.toLowerCase().includes('javascript:')),
  ).toEqual([]);

  const internalHrefs = hrefs.filter((href) => href.startsWith('/') && href !== '/llms.txt');

  expect(internalHrefs.length).toBeGreaterThan(0);
  expect(internalHrefs.filter((href) => !/^\/zh-cn(\/|$)/.test(href))).toEqual([]);
}

async function renderRouteHtml(path: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  await router.load();

  return renderToString(createElement(RouterProvider, { router }));
}

describe('HarnessInstaller', () => {
  it('shows universal prompt, switches all 5 harness tabs with verbatim commands in EN', () => {
    render(<HarnessInstaller locale="en" />);

    expect(screen.getByText(UNIVERSAL_INSTALL_PROMPT)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy prompt' })).toBeTruthy();
    expect(screen.getByText(/127\.0\.0\.1/)).toBeTruthy();
    expect(screen.getByText(/~\/\.inquest\/mcp-bridge\.json/)).toBeTruthy();

    for (const tab of HARNESS_INSTALL_TABS) {
      const trigger = screen.getByRole('tab', { name: tab.label });

      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-selected')).toBe('true');

      const panel = screen.getByRole('tabpanel', { name: tab.label });
      const commandRegion = within(panel).getByRole('region', {
        name: `${tab.label} install command`,
      });

      expect(commandRegion.tabIndex).toBe(0);
      expect(commandRegion.textContent).toContain(tab.command);
    }

    expect(screen.queryByRole('complementary', { name: 'Pre-release npm status' })).toBeNull();
  });

  it('keeps commands verbatim in ZH-CN and renders localized controls', () => {
    render(<HarnessInstaller locale="zh-cn" />);

    expect(screen.getByText(UNIVERSAL_INSTALL_PROMPT)).toBeTruthy();
    expect(screen.getByRole('button', { name: '复制提示词' })).toBeTruthy();

    for (const tab of HARNESS_INSTALL_TABS) {
      const localizedLabel = INQUEST_DICTIONARY['zh-cn'].installer.tabs[tab.id].label;
      const trigger = screen.getByRole('tab', { name: localizedLabel });

      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-selected')).toBe('true');

      const panel = screen.getByRole('tabpanel', { name: localizedLabel });

      expect(panel.textContent).toContain(tab.command);
    }
  });

  it('renders pre-release fallback notice when packageStatus is unpublished', () => {
    render(<HarnessInstaller locale="en" packageStatus="unpublished" />);

    const fallbackLink = screen.getByRole('link', { name: /INSTALL\.md/ });

    expect(fallbackLink.getAttribute('href')).toBe(SITE_CONFIG.mcpInstallFallbackUrl);
  });
});

describe('RulesOverview', () => {
  it('renders all 5 rule groups and all 22 rule IDs with product-local docs links', () => {
    const { container, rerender } = render(<RulesOverview locale="en" />);

    for (const rule of getRuleItems('en')) {
      expect(container.textContent).toContain(rule.id);
      expect(container.textContent).toContain(rule.title);
    }

    for (const group of getRuleGroups('en')) {
      expect(group.docsUrl).toBe(`/docs/rules/${group.id}`);
      expect(container.querySelector(`a[href="${group.docsUrl}"]`)).toBeTruthy();
    }

    rerender(<RulesOverview locale="zh-cn" />);
    assertZhInternalLinksPrefixed(container);
  });
});

describe('InquestPage and bilingual routes', () => {
  it('maintains strict EN and ZH-CN dictionary shape parity', () => {
    expect(collectShapeKeys(INQUEST_DICTIONARY.en)).toEqual(
      collectShapeKeys(INQUEST_DICTIONARY['zh-cn']),
    );
  });

  it('renders data-pagefind-body with product-local docs links and external hub privacy link', () => {
    const { container, rerender } = render(<InquestPage locale="en" />);

    expect(container.querySelector('[data-pagefind-body]')).toBeTruthy();
    expect(container.querySelector('main')).toBeNull();
    expect(container.querySelectorAll('select')).toHaveLength(0);
    expect(
      screen.getByRole('link', { name: /Read full rule reference/ }).getAttribute('href'),
    ).toBe('/docs/rules');
    expect(screen.getByRole('link', { name: /Privacy & Permissions/ }).getAttribute('href')).toBe(
      'https://judexlabs.com/privacy/inquest',
    );

    rerender(<InquestPage locale="zh-cn" />);

    expect(screen.getByRole('link', { name: /阅读完整规则参考/ }).getAttribute('href')).toBe(
      '/zh-cn/docs/rules',
    );
    expect(screen.getByRole('link', { name: /隐私与权限说明/ }).getAttribute('href')).toBe(
      'https://judexlabs.com/zh-cn/privacy/inquest',
    );
    assertZhInternalLinksPrefixed(container);
  });

  it('renders EN and ZH-CN TanStack Router SSR routes with canonical URLs on inquest.judexlabs.com', async () => {
    const enHtml = await renderRouteHtml('/');
    const zhHtml = await renderRouteHtml('/zh-cn');
    const enDocsHtml = await renderRouteHtml('/docs');
    const zhDocsHtml = await renderRouteHtml('/zh-cn/docs');

    expect(enHtml).toContain(`<title>${INQUEST_DICTIONARY.en.metaTitle}</title>`);
    expect(enHtml).toContain('<link rel="canonical" href="https://inquest.judexlabs.com/"/>');
    expect(enHtml).toContain(
      '<link rel="alternate" hrefLang="zh-Hans" href="https://inquest.judexlabs.com/zh-cn"/>',
    );
    expect(enHtml).toContain('data-pagefind-body="true"');

    expect(zhHtml).toContain(`<title>${INQUEST_DICTIONARY['zh-cn'].metaTitle}</title>`);
    expect(zhHtml).toContain('<link rel="canonical" href="https://inquest.judexlabs.com/zh-cn"/>');
    expect(zhHtml).toContain(
      '<link rel="alternate" hrefLang="en" href="https://inquest.judexlabs.com/"/>',
    );

    expect(enDocsHtml).toContain(
      '<link rel="canonical" href="https://inquest.judexlabs.com/docs"/>',
    );
    expect(zhDocsHtml).toContain(
      '<link rel="canonical" href="https://inquest.judexlabs.com/zh-cn/docs"/>',
    );

    expect(buildInquestSoftwareApplicationJsonLd('en')).toMatchObject({
      '@type': 'SoftwareApplication',
      name: 'Inquest',
      softwareVersion: SITE_CONFIG.version,
      url: 'https://inquest.judexlabs.com/',
    });
    expect(buildInquestSoftwareApplicationJsonLd('zh-cn')).toMatchObject({
      '@type': 'SoftwareApplication',
      name: 'Inquest',
      softwareVersion: SITE_CONFIG.version,
      url: 'https://inquest.judexlabs.com/zh-cn',
    });
  });
});
