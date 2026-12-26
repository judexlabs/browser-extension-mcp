import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { MDX_COMPONENTS, WebsiteDocsCard } from '@/components/mdx';
import { ProductVersion } from '@/components/mdx/product-version';
import { RuleIndexTable } from '@/components/mdx/rule-index-table';
import { UpstreamCount } from '@/components/mdx/upstream-count';
import { Callout } from '@/components/rubric/docs/callout';
import { DocsCardGrid } from '@/components/rubric/docs/card-grid';
import { CodeBlock } from '@/components/rubric/docs/code-block';
import { DocsBadge } from '@/components/rubric/docs/docs-badge';
import { DocsTabItem, DocsTabs } from '@/components/rubric/docs/docs-tabs';
import { Steps } from '@/components/rubric/docs/steps';
import { INQUEST_SITE_DATA } from '@/data/site-data';

afterEach(() => {
  cleanup();
});

describe('MDX components', () => {
  it('renders Callout variants with default and custom titles using note role', () => {
    render(
      <>
        <Callout>Default note body</Callout>
        <Callout type="tip" title="Pro tip">
          Tip body
        </Callout>
        <Callout type="caution">Caution body</Callout>
        <Callout type="danger" title="Stop">
          Danger body
        </Callout>
      </>,
    );

    expect(screen.getByRole('note', { name: 'Note' }).getAttribute('data-callout-type')).toBe(
      'note',
    );
    expect(screen.getByRole('note', { name: 'Pro tip' }).getAttribute('data-callout-type')).toBe(
      'tip',
    );
    expect(screen.getByRole('note', { name: 'Caution' }).getAttribute('data-callout-type')).toBe(
      'caution',
    );
    expect(screen.getByRole('note', { name: 'Stop' }).getAttribute('data-callout-type')).toBe(
      'danger',
    );
  });

  it('renders DocsBadge variants with text and data attribute', () => {
    const { container } = render(
      <>
        <DocsBadge text="Default" />
        <DocsBadge text="Veto" variant="danger" />
        <DocsBadge text="Warn" variant="caution" />
      </>,
    );

    expect(screen.getByText('Default')).toBeInTheDocument();
    expect(container.querySelector('[data-badge-variant="danger"]')?.textContent).toBe('Veto');
    expect(container.querySelector('[data-badge-variant="caution"]')?.textContent).toBe('Warn');
  });

  it('renders DocsCardGrid and WebsiteDocsCard with valid lucide icons and ignores unknown icons', () => {
    const { container } = render(
      <DocsCardGrid>
        <WebsiteDocsCard title="Quick Start" icon="rocket">
          Start here.
        </WebsiteDocsCard>
        <WebsiteDocsCard title="No Icon">Plain card.</WebsiteDocsCard>
        <WebsiteDocsCard title="Invalid Icon" icon="not-an-icon">
          Still renders cleanly.
        </WebsiteDocsCard>
      </DocsCardGrid>,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Quick Start' })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-card-icon]').length).toBe(1);
    expect(container.querySelector('[data-card-icon="rocket"]')).not.toBeNull();
  });

  it('renders Steps wrapper around an ordered list', () => {
    const { container } = render(
      <Steps>
        <ol>
          <li>First step</li>
          <li>Second step</li>
        </ol>
      </Steps>,
    );

    expect(container.querySelectorAll('.rubric-steps ol > li').length).toBe(2);
  });

  it('renders interactive Rubric DocsTabs and keeps panels mounted via MDX_COMPONENTS', () => {
    const TabsComponent = MDX_COMPONENTS['Tabs'] as typeof DocsTabs;
    const { container } = render(
      <TabsComponent
        items={[
          { value: 'antigravity', label: 'Antigravity' },
          { value: 'claude-code', label: 'Claude Code' },
        ]}
      >
        <DocsTabItem value="antigravity">Install with agy</DocsTabItem>
        <DocsTabItem value="claude-code">Install with Claude</DocsTabItem>
      </TabsComponent>,
    );

    const tabsRoot = container.querySelector('[data-slot="docs-tabs"]');

    expect(tabsRoot?.className).toContain('[&_[data-slot=tabs-list]]:flex-wrap');
    expect(screen.getByText('Install with agy')).toBeVisible();
    expect(screen.getByText('Install with Claude')).not.toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'Claude Code' }));
    expect(screen.getByText('Install with Claude')).toBeVisible();
  });

  it('renders ProductVersion and UpstreamCount directly from INQUEST_SITE_DATA', () => {
    const { container } = render(
      <>
        <ProductVersion product="inquest" artifact="mcp" />
        <ProductVersion product="inquest" artifact="extension" />
        <UpstreamCount source="inquest-mcp" metric="rules" />
        <UpstreamCount source="inquest-mcp" metric="seoGeoChecks" />
        <UpstreamCount source="inquest-mcp" metric="mcpTools" />
      </>,
    );

    expect(container.textContent).toContain(INQUEST_SITE_DATA.mcpVersion);
    expect(container.textContent).toContain(INQUEST_SITE_DATA.extensionVersion);
    expect(container.textContent).toContain(String(INQUEST_SITE_DATA.rules.length));
    expect(container.textContent).toContain(String(INQUEST_SITE_DATA.seoGeoChecks.length));
    expect(container.textContent).toContain(String(INQUEST_SITE_DATA.mcpTools.length));
  });

  it('renders RuleIndexTable with product-local /docs/rules/ and /zh-cn/docs/rules/ anchor links', () => {
    const { container } = render(
      <>
        <RuleIndexTable source="inquest-mcp" locale="en" />
        <RuleIndexTable source="inquest-mcp" locale="zh-cn" />
      </>,
    );

    expect(
      container.querySelector('a[href="/docs/rules/hard-defects#layouthorizontal-overflow"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('a[href="/zh-cn/docs/rules/hard-defects#layouthorizontal-overflow"]'),
    ).not.toBeNull();
    expect(container.querySelector('a[href*="/docs/inquest/"]')).toBeNull();
    expect(screen.getByText('Rule ID')).toBeInTheDocument();
    expect(screen.getByText('规则 ID')).toBeInTheDocument();
    expect(container.querySelectorAll('[role="region"][tabindex="0"]').length).toBe(2);
  });

  it('renders CodeBlock with title, language label, copy button, and focusable pre', () => {
    render(
      <CodeBlock data-title="example.ts" data-lang="ts" className="shiki">
        <code>
          <span>const x = 1;</span>
        </code>
      </CodeBlock>,
    );

    expect(screen.getByText('example.ts')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'example.ts code block' }).getAttribute('tabindex'),
    ).toBe('0');
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeInTheDocument();
  });

  it('exports all 10 MDX components plus pre and table overrides in MDX_COMPONENTS', () => {
    expect(Object.keys(MDX_COMPONENTS).toSorted()).toEqual([
      'Aside',
      'Badge',
      'Card',
      'CardGrid',
      'ProductVersion',
      'RuleIndexTable',
      'Steps',
      'TabItem',
      'Tabs',
      'UpstreamCount',
      'pre',
      'table',
    ]);
  });
});
