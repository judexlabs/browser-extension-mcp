import { describe, expect, it } from 'vite-plus/test';
import {
  AI_CRITIQUE_SCHEMA_VERSION,
  DOSSIER_SCHEMA_VERSION,
  PROBE_SCHEMA_VERSION,
  THEME_PATCH_SCHEMA_VERSION,
  VERDICT_SCHEMA_VERSION,
  formatAiCritiqueForAgent,
  formatDossierForAgent,
  formatProbeForAgent,
  serializeThemePatchCss,
  type AiCritiqueResult,
  type ElementProbe,
  type PageDossier,
  type ThemePatch,
  type Verdict,
} from '../index.ts';

function createLowContrastPatch() {
  return {
    schemaVersion: THEME_PATCH_SCHEMA_VERSION,
    id: 'raw-unnormalized',
    name: 'Raw Unnormalized',
    source: 'ai-recommended',
    targetMode: 'light',
    rationale: 'Tests pure CSS serialization without WCAG mutation.',
    roles: {
      canvas: '#ffffff',
      surface: '#fafafa',
      surfaceSubtle: '#f5f5f5',
      textPrimary: '#eeeeee',
      textMuted: '#dddddd',
      border: '#eeeeee',
      accent: '#cccccc',
      accentText: '#ffffff',
    },
    tokenOverrides: {
      '--brand': '#112233',
      '--color-canvas': '#ff00ff',
      'invalid-prop': '#000000',
      '--bad;inject': 'url(x)',
    },
  } satisfies ThemePatch;
}

function createSampleDossier() {
  return {
    schemaVersion: DOSSIER_SCHEMA_VERSION,
    timestamp: 1700000000000,
    durationMs: 8,
    meta: {
      url: 'http://localhost:5173/orders',
      title: 'Orders Console',
      lang: 'en',
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0, devicePixelRatio: 2 },
      documentHeight: 1600,
    },
    contentCues: {
      h1Text: 'Orders',
      navItems: ['Orders', 'Settings'],
      primaryHeadings: ['Recent Orders'],
      textExcerpt: 'Track and approve orders.',
    },
    palette: {
      mode: 'light',
      roles: [],
      rootColorTokens: [
        {
          name: '--color-canvas',
          rawValue: '#ffffff',
          resolvedHex: '#ffffff',
          inferredRole: 'canvas',
        },
      ],
      distinctNeutralCount: 2,
      distinctAccentCount: 1,
    },
    typography: {
      bodyFont: 'Inter',
      bodySizePx: 14,
      headingFont: 'Inter',
      levels: [],
    },
    regions: [],
    interactionPatterns: {
      forms: [],
      tables: [],
      lists: [],
      dialogCount: 0,
      openDialogCount: 0,
      primaryCtas: [],
    },
    deterministicSummary: {
      vetoCount: 1,
      warnCount: 0,
      countsByRule: { 'layout/horizontal-overflow': 1 },
    },
  } satisfies PageDossier;
}

function createSampleVerdict() {
  return {
    schemaVersion: VERDICT_SCHEMA_VERSION,
    url: 'http://localhost:5173/orders',
    title: 'Orders Console',
    timestamp: 1700000000000,
    durationMs: 12,
    viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0, devicePixelRatio: 2 },
    summary: { total: 1, vetoCount: 1, warnCount: 0 },
    rulesExecuted: ['layout/horizontal-overflow'],
    findings: [
      {
        id: 'f-1',
        ruleId: 'layout/horizontal-overflow',
        category: 'layout',
        severity: 'veto',
        selector: '.wide-table',
        elementTag: 'table',
        message: 'Overflows viewport by 40px.',
        evidence: { overflowPx: 40 },
        rect: { top: 0, left: 0, width: 1320, height: 400, right: 1320, bottom: 400 },
        fixHint: 'Wrap table in overflow-x-auto container.',
      },
    ],
  } satisfies Verdict;
}

function createSampleProbe(ruleId: string) {
  const rect = { top: 10, left: 20, width: 120, height: 40, right: 140, bottom: 50 };

  const color = {
    raw: 'rgb(17, 24, 39)',
    hex: '#111827',
    oklch: 'oklch(0.21 0.03 264)',
    alpha: 1,
    transparent: false,
  };

  const bg = {
    raw: 'rgb(255, 255, 255)',
    hex: '#ffffff',
    oklch: 'oklch(1 0 0)',
    alpha: 1,
    transparent: false,
  };

  return {
    schemaVersion: PROBE_SCHEMA_VERSION,
    detail: 'summary',
    timestamp: 1700000000000,
    durationMs: 1.5,
    identity: {
      tag: 'button',
      id: 'save',
      classes: ['btn'],
      selector: '#save',
      role: 'button',
      accessibleName: 'Save',
      textPreview: 'Save',
    },
    boxModel: {
      rect,
      contentRect: rect,
      paddingRect: rect,
      marginRect: rect,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      border: { top: 0, right: 0, bottom: 0, left: 0 },
      padding: { top: 8, right: 12, bottom: 8, left: 12 },
      boxSizing: 'border-box',
      scrollWidth: 120,
      scrollHeight: 40,
      clientWidth: 120,
      clientHeight: 40,
    },
    layout: {
      display: 'inline-flex',
      position: 'static',
      zIndex: 'auto',
      createsStackingContext: false,
      overflowX: 'visible',
      overflowY: 'visible',
    },
    typography: {
      fontFamily: 'Inter, sans-serif',
      activeFont: 'Inter',
      fontSize: '14px',
      fontSizePx: 14,
      fontWeight: '500',
      lineHeight: '20px',
      lineHeightPx: 20,
      hasVisibleText: true,
      letterSpacing: '0px',
      textAlign: 'center',
      color,
      contrast: {
        foreground: color,
        ratio: 17.74,
        aaPass: true,
        aaaPass: true,
        isLargeText: false,
        uncertainBackground: false,
        effectiveBackground: bg,
      },
    },
    surface: {
      backgroundColor: bg,
      backgroundImage: 'none',
      borderRadius: '6px',
      border: '0px none rgb(17, 24, 39)',
      boxShadow: 'none',
      opacity: 1,
      backdropFilter: 'none',
      transform: 'none',
      cursor: 'pointer',
    },
    diagnostics: [
      {
        id: 'd-1',
        ruleId,
        category: 'style',
        severity: 'warn',
        selector: '#save',
        elementTag: 'button',
        message: 'Sample diagnostic.',
        evidence: { ratio: 2.1 },
        rect,
      },
    ],
  } satisfies ElementProbe;
}

describe('@judexlabs/browser-extension-protocol pure agent formatters', () => {
  it('serializes ThemePatch CSS verbatim without WCAG normalization and guards property names', () => {
    const patch = createLowContrastPatch();
    const css = serializeThemePatchCss(patch, [{ name: '--page-bg', role: 'canvas' }]);

    expect(css).toContain('--color-canvas: #ffffff;');
    expect(css).toContain('--color-text-primary: #eeeeee;');
    expect(css).toContain('--page-bg: #ffffff;');
    expect(css).toContain('--brand: #112233;');
    expect(css).not.toContain('#ff00ff');
    expect(css).not.toContain('invalid-prop');
    expect(css).not.toContain('--bad;inject');
  });

  it('formats AiCritique with verbatim serializeThemePatchCss by default and honors custom formatThemeCss', () => {
    const critique: AiCritiqueResult = {
      schemaVersion: AI_CRITIQUE_SCHEMA_VERSION,
      provider: 'openai-compatible',
      model: 'gpt-4o',
      locale: 'en',
      timestamp: 1700000000000,
      durationMs: 320,
      usedScreenshot: true,
      scenario: {
        pageType: 'Orders Dashboard',
        inferredAudience: 'Ops engineers',
        visualTone: 'Crisp utility',
      },
      color: {
        assessment: 'needs-improvement',
        summary: 'Low contrast text.',
        items: [],
        recommendedThemes: [createLowContrastPatch()],
      },
      layout: { assessment: 'good', summary: 'Balanced grid.', items: [] },
      interaction: { assessment: 'good', summary: 'Clear actions.', items: [] },
    };

    const defaultMarkdown = formatAiCritiqueForAgent(critique);

    expect(defaultMarkdown).toContain('--color-text-primary: #eeeeee;');

    const customMarkdown = formatAiCritiqueForAgent(critique, null, null, {
      formatThemeCss: () => ':root {\n  --color-text-primary: #111111;\n}\n',
    });

    expect(customMarkdown).toContain('--color-text-primary: #111111;');
    expect(customMarkdown).not.toContain('--color-text-primary: #eeeeee;');
  });

  it('formats PageDossier with optional Verdict summary', () => {
    const markdown = formatDossierForAgent(createSampleDossier(), createSampleVerdict());

    expect(markdown).toContain('## Page Dossier');
    expect(markdown).toContain('http://localhost:5173/orders');
    expect(markdown).toContain('1280×800px');
    expect(markdown).toContain('`light`');
    expect(markdown).toContain('layout/horizontal-overflow');
  });

  it('formats ElementProbe with rule catalog standards and omits standards for unknown rules', () => {
    const knownMarkdown = formatProbeForAgent(createSampleProbe('style/low-contrast'), {
      url: 'http://localhost:5173/orders',
    });

    expect(knownMarkdown).toContain('## Element Probe: `<button>` (`#save`)');
    expect(knownMarkdown).toContain('- **URL:** http://localhost:5173/orders');
    expect(knownMarkdown).toContain('- Standards:');

    const unknownMarkdown = formatProbeForAgent(createSampleProbe('custom/unknown-rule'));

    expect(unknownMarkdown).not.toContain('- Standards:');
  });
});
