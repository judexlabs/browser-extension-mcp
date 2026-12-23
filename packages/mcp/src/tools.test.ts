import {
  DESIGN_SPEC_SCHEMA_VERSION,
  DOSSIER_SCHEMA_VERSION,
  PROBE_SCHEMA_VERSION,
  THEME_PATCH_SCHEMA_VERSION,
  VERDICT_SCHEMA_VERSION,
  createIdlePageJudgeState,
  type DesignSpecRpcResult,
  type ElementDistance,
  type ElementProbe,
  type McpResolvedTab,
  type McpRpcError,
  type McpRpcMethod,
  type McpTabSummary,
  type PageDossier,
  type ReviewNotesRpcResult,
  type SeoGeoAiAdvice,
  type SeoGeoGetReportRpcResult,
  type SeoGeoReport,
  type SeoGeoReportSummary,
  type SeoGeoRunRpcResult,
  type ThemePreviewRpcResult,
  type Verdict,
  SEO_GEO_AI_SCHEMA_VERSION,
  SEO_GEO_SCHEMA_VERSION,
} from '@judexlabs/inquest-protocol';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import type { BridgeRpcResult } from './hub.ts';
import { createInquestMcpServer } from './server.ts';

const EXPECTED_TOOLS = [
  'inquest_capture_viewport',
  'inquest_clear_overlay',
  'inquest_focus_target',
  'inquest_get_design_spec',
  'inquest_get_dossier',
  'inquest_get_page_state',
  'inquest_get_review_notes',
  'inquest_get_seo_geo_report',
  'inquest_list_tabs',
  'inquest_preview_theme',
  'inquest_probe_element',
  'inquest_resolve_review_notes',
  'inquest_restore_theme',
  'inquest_run',
  'inquest_run_seo_geo',
  'inquest_set_design_spec',
];

const RESOLVED_TAB: McpResolvedTab = {
  tabId: 7,
  url: 'http://localhost:5173/dashboard',
  title: 'Dashboard',
  active: true,
};

const SAMPLE_TABS: McpTabSummary[] = [
  { ...RESOLVED_TAB, windowId: 1, origin: 'http://localhost:5173', source: 'localhost' },
];

const VIEWPORT = { width: 1280, height: 720, scrollX: 0, scrollY: 0, devicePixelRatio: 2 };
const RECT = { top: 10, left: 20, width: 120, height: 40, right: 140, bottom: 50 };
const EDGES = { top: 0, right: 0, bottom: 0, left: 0 };

const COLOR = {
  raw: 'rgb(17, 24, 39)',
  hex: '#111827',
  oklch: 'oklch(0.21 0.03 264)',
  alpha: 1,
  transparent: false,
};

const SAMPLE_VERDICT: Verdict = {
  schemaVersion: VERDICT_SCHEMA_VERSION,
  url: RESOLVED_TAB.url,
  title: RESOLVED_TAB.title,
  timestamp: 1_700_000_000_000,
  durationMs: 14,
  viewport: VIEWPORT,
  summary: { total: 1, vetoCount: 1, warnCount: 0 },
  findings: [
    {
      id: 'f-1',
      ruleId: 'layout/horizontal-overflow',
      category: 'layout',
      severity: 'veto',
      selector: '#hero',
      elementTag: 'section',
      message: 'Element overflows viewport width.',
      evidence: { overflowPx: 24 },
      rect: RECT,
      fixHint: 'Apply overflow-x: clip or constrain width.',
    },
  ],
  rulesExecuted: ['layout/horizontal-overflow'],
};

const SAMPLE_DOSSIER: PageDossier = {
  schemaVersion: DOSSIER_SCHEMA_VERSION,
  timestamp: 1_700_000_000_000,
  durationMs: 18,
  meta: {
    url: RESOLVED_TAB.url,
    title: RESOLVED_TAB.title,
    lang: 'en',
    viewport: VIEWPORT,
    documentHeight: 1600,
  },
  contentCues: {
    h1Text: 'Overview',
    navItems: ['Home'],
    primaryHeadings: ['Overview'],
    textExcerpt: 'Metrics.',
  },
  palette: {
    mode: 'light',
    roles: [
      { role: 'canvas', hex: '#ffffff', oklch: 'oklch(1 0 0)', areaRatio: 0.7, sampleCount: 10 },
    ],
    rootColorTokens: [{ name: '--bg', rawValue: '#ffffff', resolvedHex: '#ffffff' }],
    distinctNeutralCount: 3,
    distinctAccentCount: 1,
  },
  typography: {
    bodyFont: 'Inter',
    bodySizePx: 14,
    headingFont: 'Inter',
    levels: [{ tag: 'h1', sizePx: 28, weight: 600, lineHeightPx: 34, count: 1 }],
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
};

const SAMPLE_PROBE: ElementProbe = {
  schemaVersion: PROBE_SCHEMA_VERSION,
  detail: 'full',
  timestamp: 1_700_000_000_000,
  durationMs: 5,
  identity: {
    tag: 'button',
    id: 'save-btn',
    classes: ['primary'],
    selector: '#save-btn',
    role: 'button',
    accessibleName: 'Save',
    textPreview: 'Save',
  },
  boxModel: {
    rect: RECT,
    contentRect: RECT,
    paddingRect: RECT,
    marginRect: RECT,
    margin: EDGES,
    border: EDGES,
    padding: EDGES,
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
    fontFamily: 'Inter',
    activeFont: 'Inter',
    fontSize: '14px',
    fontSizePx: 14,
    lineHeight: '20px',
    lineHeightPx: 20,
    fontWeight: '500',
    letterSpacing: 'normal',
    textAlign: 'center',
    color: COLOR,
    hasVisibleText: true,
    contrast: null,
  },
  surface: {
    backgroundColor: COLOR,
    backgroundImage: 'none',
    border: 'none',
    borderRadius: '8px',
    boxShadow: 'none',
    opacity: 1,
    backdropFilter: 'none',
    transform: 'none',
    cursor: 'pointer',
  },
  diagnostics: [],
};

const SAMPLE_DISTANCE: ElementDistance = {
  fromSelector: '#save-btn',
  toSelector: '#cancel-btn',
  fromRect: RECT,
  toRect: { top: 10, left: 156, width: 100, height: 40, right: 256, bottom: 50 },
  relation: 'disjoint',
  guides: [
    { axis: 'x', x1: 140, y1: 30, x2: 156, y2: 30, distancePx: 16, label: '16px', kind: 'gap' },
  ],
  extensions: [],
};

const SAMPLE_THEME_RESULT: ThemePreviewRpcResult & { resolvedTab: McpResolvedTab } = {
  state: {
    active: true,
    comparingOriginal: false,
    activePatch: {
      schemaVersion: THEME_PATCH_SCHEMA_VERSION,
      id: 'mcp-custom',
      name: 'Warm Slate',
      source: 'mcp-agent',
      targetMode: 'light',
      rationale: 'Raise body contrast.',
      roles: {
        canvas: '#faf9f7',
        surface: '#ffffff',
        surfaceSubtle: '#f3f1ed',
        textPrimary: '#1a1918',
        textMuted: '#5b564f',
        border: '#dfd9d0',
        accent: '#0f5c4d',
        accentText: '#ffffff',
      },
      wcagAdjusted: true,
      wcagNotes: ['Darkened textMuted for 4.5:1 AA contrast.'],
    },
    availablePatches: [],
    trackSummary: { matchedRootTokens: 4, mappedFallbackElements: 2 },
  },
  css: ':root {\n  --color-canvas: #faf9f7;\n  --color-accent: #0f5c4d;\n}\n',
  resolvedTab: RESOLVED_TAB,
};

const SAMPLE_DESIGN_SPEC_RESULT: DesignSpecRpcResult & { resolvedTab: McpResolvedTab } = {
  origin: 'http://localhost:5173',
  spec: {
    schemaVersion: DESIGN_SPEC_SCHEMA_VERSION,
    name: 'Editorial Light',
    source: 'design-md',
    path: 'DESIGN.md',
    colors: { allowed: ['#faf9f6', '#111827'] },
    typography: { allowedFonts: ['Inter'] },
    radii: { allowedPx: [4, 8] },
    forbidden: ['gradient-text'],
  },
  summary: {
    origin: 'http://localhost:5173',
    name: 'Editorial Light',
    source: 'design-md',
    path: 'DESIGN.md',
    tokenCount: 2,
    forbiddenCount: 1,
    updatedAt: 1_700_000_000_000,
  },
  warnings: ['Ignored unrecognized token line.'],
  resolvedTab: RESOLVED_TAB,
};

const SAMPLE_REVIEW_NOTES_RESULT: ReviewNotesRpcResult & { resolvedTab: McpResolvedTab } = {
  routeKey: 'http://localhost:5173/dashboard',
  notes: [
    {
      id: 'note-1',
      index: 1,
      status: 'open',
      routeKey: 'http://localhost:5173/dashboard',
      selector: '#save-btn',
      elementTag: 'button',
      textPreview: 'Save',
      note: 'Increase horizontal padding to match header CTA.',
      rect: RECT,
      detached: false,
      createdAt: 1_700_000_000_000,
      sourceHint: {
        framework: 'react',
        componentName: 'ToolbarActions',
        componentChain: ['DashboardPage', 'ToolbarActions'],
        filePath: 'src/components/ToolbarActions.tsx',
        line: 42,
        column: 8,
        sourceConfidence: 'exact',
      },
    },
  ],
  summary: { total: 1, openCount: 1, resolvedCount: 0 },
  resolvedTab: RESOLVED_TAB,
};

const SAMPLE_SEO_GEO_SUMMARY: SeoGeoReportSummary = {
  url: RESOLVED_TAB.url,
  routeKey: RESOLVED_TAB.url,
  timestamp: 1_700_000_000_000,
  resolvedEnvironment: 'dev',
  networkProbesEnabled: true,
  seoScore: 86,
  geoScore: 52,
  failCount: 2,
  warnCount: 3,
  hasAiAdvice: true,
};

const SAMPLE_SEO_GEO_REPORT: SeoGeoReport = {
  schemaVersion: SEO_GEO_SCHEMA_VERSION,
  url: RESOLVED_TAB.url,
  routeKey: RESOLVED_TAB.url,
  title: RESOLVED_TAB.title,
  timestamp: 1_700_000_000_000,
  durationMs: 42,
  requestedEnvironment: 'auto',
  resolvedEnvironment: 'dev',
  networkProbesEnabled: true,
  scores: {
    seo: 86,
    geo: 52,
    capsApplied: [],
    byDimension: [
      {
        dimension: 'crawlability',
        seoScore: 86,
        geoScore: 52,
        passCount: 2,
        warnCount: 1,
        failCount: 1,
        infoCount: 0,
        skippedCount: 0,
      },
    ],
  },
  summary: {
    passCount: 1,
    warnCount: 1,
    failCount: 1,
    infoCount: 0,
    skippedCount: 0,
  },
  checks: [
    {
      id: 'crawl/ssr-content-parity',
      dimension: 'crawlability',
      targets: ['seo', 'geo'],
      status: 'fail',
      priority: 'P0',
      summary: 'Raw HTML lacks rendered body content.',
      evidence: { rawTextUnits: 0, domTextUnits: 240 },
      fixHint: 'Render core content and h1 in SSR/SSG HTML.',
      issues: [
        {
          code: 'ssr-empty-shell',
          severity: 'fail',
          message: 'Raw HTML returned an empty app shell.',
          selector: '#root',
        },
      ],
    },
  ],
  ssrParity: {
    available: true,
    rawStatus: 200,
    rawTextUnits: 0,
    domTextUnits: 240,
    retentionRatio: 0,
    rawHasH1: false,
    domHasH1: true,
    h1Matches: false,
    rawHasTitle: true,
    rawHasDescription: true,
    rawHasCanonical: false,
    rawJsonLdCount: 0,
    domJsonLdCount: 1,
    truncatedHtml: false,
  },
  crawlerMatrix: null,
  discoveryFiles: [],
  jsonLdBlocks: [],
  citability: {
    mainTextUnits: 240,
    hasSemanticLandmark: true,
    leadAnswerCandidate: true,
    leadAnswerUnits: 45,
    listCount: 1,
    tableCount: 0,
    faqDetected: false,
    numericFactCount: 3,
    externalRefCount: 2,
    imageCount: 1,
    missingAltCount: 0,
    weakAnchorCount: 0,
    hasAuthor: false,
    hasPublishedDate: false,
    hasModifiedDate: false,
    hasSameAs: false,
    hasBreadcrumb: false,
  },
};

const SAMPLE_SEO_GEO_AI_ADVICE: SeoGeoAiAdvice = {
  schemaVersion: SEO_GEO_AI_SCHEMA_VERSION,
  routeKey: RESOLVED_TAB.url,
  timestamp: 1_700_000_000_500,
  durationMs: 1200,
  locale: 'en',
  provider: 'openai-compatible',
  model: 'gpt-4o-mini',
  inferredQueries: ['dashboard metrics overview'],
  citabilityAssessment: {
    level: 'moderate',
    summary: 'Readable structure, but rendered client-side only.',
  },
  recommendations: [
    {
      id: 'rec-1',
      target: 'geo',
      impact: 'high',
      title: 'Pre-render primary content',
      rationale: 'No-JS crawlers see an empty shell.',
      suggestion: 'Emit SSR HTML for main dashboard overview copy.',
      relatedCheckIds: ['crawl/ssr-content-parity'],
    },
  ],
  drafts: {
    titleSuggestion: 'Dashboard Overview — Metrics & Status',
  },
};

const SAMPLE_SEO_GEO_RUN_RESULT: SeoGeoRunRpcResult = {
  report: SAMPLE_SEO_GEO_REPORT,
  aiAdvice: null,
  resolvedTab: RESOLVED_TAB,
};

const SAMPLE_SEO_GEO_GET_RESULT: SeoGeoGetReportRpcResult = {
  report: SAMPLE_SEO_GEO_REPORT,
  aiAdvice: SAMPLE_SEO_GEO_AI_ADVICE,
  resolvedTab: RESOLVED_TAB,
};

const SAMPLE_VERDICT_WITH_DIFF_AND_SOURCE: Verdict = {
  ...SAMPLE_VERDICT,
  findings: [
    {
      ...SAMPLE_VERDICT.findings[0]!,
      sourceHint: {
        framework: 'react',
        componentName: 'HeroSection',
        componentChain: ['App', 'HeroSection'],
        filePath: 'src/HeroSection.tsx',
        line: 18,
        sourceConfidence: 'exact',
      },
    },
  ],
  diff: {
    baselineTimestamp: 1_699_999_999_000,
    comparedRuleCount: 1,
    skippedRuleCount: 0,
    viewportChanged: false,
    designSpecChanged: false,
    fixedCount: 1,
    persistedCount: 1,
    regressedCount: 0,
    fixed: [
      {
        fingerprint: 'abcdef123456',
        ruleId: 'style/low-contrast',
        selector: '.caption',
        severity: 'warn',
        message: 'Low contrast.',
      },
    ],
    persisted: [],
    regressed: [],
  },
};

interface RecordedCall {
  method: McpRpcMethod;
  params: Record<string, unknown> | undefined;
  timeoutMs: number | undefined;
}

const closers: Array<() => Promise<void>> = [];

async function connectTestClient(
  handler: (
    method: McpRpcMethod,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ) => Promise<BridgeRpcResult> | BridgeRpcResult,
) {
  const calls: RecordedCall[] = [];

  const transport = {
    invoke: async (method: McpRpcMethod, params?: Record<string, unknown>, timeoutMs?: number) => {
      calls.push({ method, params, timeoutMs });

      return await handler(method, params, timeoutMs);
    },
  };

  const server = createInquestMcpServer(transport);
  const client = new Client({ name: 'inquest-test-client', version: '0.1.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  closers.push(async () => {
    await Promise.all([client.close(), server.close()]);
  });

  const invokeTool = async (name: string, args: Record<string, unknown>) =>
    (await client.callTool({ name, arguments: args })) as CallToolResult;

  return { client, calls, invokeTool };
}

function getTextBlocks(result: CallToolResult) {
  return result.content
    .filter((block): block is { type: 'text'; text: string } => block.type === 'text')
    .map((block) => block.text);
}

afterEach(async () => {
  while (closers.length > 0) {
    const close = closers.pop();

    if (close !== undefined) {
      await close();
    }
  }
});

describe('Inquest MCP tools', () => {
  it('lists the exact 16 inquest_* tools and exposes 06B Meridian Split serverInfo metadata', async () => {
    const { client } = await connectTestClient(() => ({ ok: true, data: [] }));

    const serverInfo = client.getServerVersion();

    expect(serverInfo?.name).toBe('inquest');
    expect(serverInfo?.title).toBe('Inquest');
    expect(serverInfo?.websiteUrl).toBe('https://github.com/judexlabs/inquest-mcp');
    expect(serverInfo?.icons).toHaveLength(1);

    const icon = serverInfo?.icons?.[0];

    expect(icon?.mimeType).toBe('image/svg+xml');
    expect(icon?.sizes).toEqual(['any']);
    expect(icon?.src.startsWith('data:image/svg+xml;base64,')).toBe(true);

    const decodedSvg = Buffer.from(
      (icon?.src ?? '').replace('data:image/svg+xml;base64,', ''),
      'base64',
    ).toString('utf8');

    expect(decodedSvg).toContain('M 50 10 A 40 40 0 1 1 10 50 H 30 A 20 20 0 0 0 50 70 Z');
    expect(decodedSvg).toContain('M 10.62 43 A 40 40 0 0 1 43 10.62 V 43 Z');

    const list = await client.listTools();

    const names = list.tools.map((tool) => tool.name).sort();

    expect(names).toEqual(EXPECTED_TOOLS);
  });

  it('forwards all 16 tools with expected RPC method names, timeouts, and payloads', async () => {
    const pageState = {
      ...createIdlePageJudgeState(),
      overlayActive: true,
      verdict: SAMPLE_VERDICT,
      dossier: SAMPLE_DOSSIER,
      designSpecSummary: SAMPLE_DESIGN_SPEC_RESULT.summary,
      reviewNotesSummary: SAMPLE_REVIEW_NOTES_RESULT.summary,
      seoGeoSummary: SAMPLE_SEO_GEO_SUMMARY,
    };

    const { calls, invokeTool } = await connectTestClient((method, params) => {
      switch (method) {
        case 'list_tabs':
          return { ok: true, data: SAMPLE_TABS };
        case 'get_page_state':
          return { ok: true, data: { state: pageState, resolvedTab: RESOLVED_TAB } };
        case 'run_inquest':
          return {
            ok: true,
            data: {
              verdict: SAMPLE_VERDICT_WITH_DIFF_AND_SOURCE,
              dossier: params?.includeDossier === false ? null : SAMPLE_DOSSIER,
              resolvedTab: RESOLVED_TAB,
            },
          };
        case 'get_dossier':
          return {
            ok: true,
            data: {
              routeKey: RESOLVED_TAB.url,
              url: RESOLVED_TAB.url,
              dossier: SAMPLE_DOSSIER,
              findings: [],
              resolvedTab: RESOLVED_TAB,
            },
          };
        case 'probe_element':
          return {
            ok: true,
            data: {
              probe: SAMPLE_PROBE,
              distance: SAMPLE_DISTANCE,
              highlighted: true,
              resolvedTab: RESOLVED_TAB,
            },
          };
        case 'capture_viewport':
          return {
            ok: true,
            data: {
              imageBase64: 'AAAA',
              mimeType: 'image/jpeg',
              viewport: VIEWPORT,
              includeOverlays: false,
              resolvedTab: RESOLVED_TAB,
            },
          };
        case 'focus_target':
          return { ok: true, data: { focused: true, resolvedTab: RESOLVED_TAB } };
        case 'clear_overlay':
          return { ok: true, data: { cleared: true, resolvedTab: RESOLVED_TAB } };
        case 'preview_theme':
          return { ok: true, data: SAMPLE_THEME_RESULT };
        case 'restore_theme':
          return { ok: true, data: { state: pageState.themePreview, resolvedTab: RESOLVED_TAB } };
        case 'get_design_spec':
        case 'set_design_spec':
          return { ok: true, data: SAMPLE_DESIGN_SPEC_RESULT };
        case 'get_review_notes':
        case 'resolve_review_notes':
          return { ok: true, data: SAMPLE_REVIEW_NOTES_RESULT };
        case 'run_seo_geo':
          return { ok: true, data: SAMPLE_SEO_GEO_RUN_RESULT };
        case 'get_seo_geo_report':
          return {
            ok: true,
            data:
              params?.includeAiAdvice === false
                ? { ...SAMPLE_SEO_GEO_GET_RESULT, aiAdvice: null }
                : SAMPLE_SEO_GEO_GET_RESULT,
          };
      }
    });

    const tabsRes = await invokeTool('inquest_list_tabs', {});

    expect(tabsRes.isError).not.toBe(true);
    expect(getTextBlocks(tabsRes).join('\n')).toContain('http://localhost:5173/dashboard');
    expect(tabsRes.structuredContent).toEqual({ tabs: SAMPLE_TABS });

    const stateBoth = await invokeTool('inquest_get_page_state', {
      tabId: 7,
      includeAiCritique: false,
    });

    expect(getTextBlocks(stateBoth)).toHaveLength(2);
    expect(getTextBlocks(stateBoth)[0]).toContain('Editorial Light');
    expect(getTextBlocks(stateBoth)[0]).toContain('1 open');

    expect(getTextBlocks(stateBoth)[0]).toContain(
      '- **SEO/GEO:** SEO 86 / GEO 52, fail 2, warn 3, env dev',
    );

    expect(stateBoth.structuredContent).toMatchObject({ resolvedTab: RESOLVED_TAB });

    const inquestMd = await invokeTool('inquest_run', {
      tabId: 7,
      ruleGroups: ['hard-defects', 'design-drift', 'slop'],
      showOverlay: false,
      includeDiff: true,
      resetBaseline: false,
      includeSourceHints: true,
      format: 'markdown',
    });

    expect(getTextBlocks(inquestMd)).toHaveLength(1);
    expect(getTextBlocks(inquestMd)[0]).toContain('## Page Dossier');
    expect(getTextBlocks(inquestMd)[0]).toContain('layout/horizontal-overflow');
    expect(getTextBlocks(inquestMd)[0]).toContain('Diff:');
    expect(getTextBlocks(inquestMd)[0]).toContain('src/HeroSection.tsx:18');

    const inquestNoDossier = await invokeTool('inquest_run', {
      tabId: 7,
      includeDossier: false,
      showOverlay: false,
      includeDiff: true,
      includeSourceHints: true,
      format: 'markdown',
    });

    expect(getTextBlocks(inquestNoDossier)[0]).toContain('## Deterministic Audit');
    expect(getTextBlocks(inquestNoDossier)[0]).toContain('Diff:');
    expect(getTextBlocks(inquestNoDossier)[0]).toContain('src/HeroSection.tsx:18');
    expect(getTextBlocks(inquestNoDossier)[0]).not.toContain('#undefined');

    const dossierJson = await invokeTool('inquest_get_dossier', { tabId: 7, format: 'json' });

    expect(getTextBlocks(dossierJson)).toHaveLength(1);

    expect(JSON.parse(getTextBlocks(dossierJson)[0] ?? '{}')).toMatchObject({
      resolvedTab: RESOLVED_TAB,
    });

    const probeRes = await invokeTool('inquest_probe_element', {
      tabId: 7,
      highlight: true,
      includeSourceHints: true,
      format: 'both',
    });

    expect(getTextBlocks(probeRes)).toHaveLength(2);
    expect(getTextBlocks(probeRes)[0]).toContain('#save-btn');
    expect(getTextBlocks(probeRes)[0]).toContain('16px');

    const captureRes = await invokeTool('inquest_capture_viewport', { tabId: 7 });

    expect(captureRes.content[0]).toEqual({ type: 'image', mimeType: 'image/jpeg', data: 'AAAA' });

    const captureText = getTextBlocks(captureRes).join('\n');

    expect(captureText).toContain('1280×720');
    expect(captureText).not.toContain('AAAA');

    await invokeTool('inquest_focus_target', { tabId: 7, findingId: 'f-1' });

    await invokeTool('inquest_clear_overlay', { tabId: 7 });

    const previewRes = await invokeTool('inquest_preview_theme', {
      tabId: 7,
      presetId: 'warm-editorial',
      patch: {
        name: 'Warm Slate',
        targetMode: 'light',
        rationale: 'Raise body contrast.',
        roles: { accent: '#0f5c4d' },
      },
      comparingOriginal: true,
    });

    const previewText = getTextBlocks(previewRes).join('\n');

    expect(previewText).toContain(':root {');
    expect(previewText).toContain('Darkened textMuted for 4.5:1 AA contrast.');

    expect(previewRes.structuredContent).toMatchObject({
      wcagAdjusted: true,
      wcagNotes: ['Darkened textMuted for 4.5:1 AA contrast.'],
    });

    await invokeTool('inquest_restore_theme', { tabId: 7 });

    const getSpecRes = await invokeTool('inquest_get_design_spec', { tabId: 7, format: 'both' });

    expect(getTextBlocks(getSpecRes)[0]).toContain('## Design Spec: Editorial Light');
    expect(getTextBlocks(getSpecRes)[0]).toContain('Ignored unrecognized token line.');

    const setSpecRes = await invokeTool('inquest_set_design_spec', {
      tabId: 7,
      rawText: '# DESIGN.md\n- #faf9f6',
      format: 'design-md',
    });

    expect(getTextBlocks(setSpecRes)[0]).toContain('## Design Spec: Editorial Light');

    const getNotesRes = await invokeTool('inquest_get_review_notes', {
      tabId: 7,
      status: 'all',
      format: 'both',
    });

    expect(getTextBlocks(getNotesRes)[0]).toContain('## Review Notes (1)');
    expect(getTextBlocks(getNotesRes)[0]).toContain('ToolbarActions.tsx:42:8');

    const resolveNotesRes = await invokeTool('inquest_resolve_review_notes', {
      tabId: 7,
      noteIds: ['note-1'],
      resolutionNote: 'Adjusted padding.',
      status: 'resolved',
    });

    expect(getTextBlocks(resolveNotesRes)[0]).toContain('## Review Notes (1)');

    const runSeoGeoRes = await invokeTool('inquest_run_seo_geo', { tabId: 7 });

    expect(runSeoGeoRes.isError).not.toBe(true);
    expect(getTextBlocks(runSeoGeoRes)).toHaveLength(2);
    expect(getTextBlocks(runSeoGeoRes)[0]).toContain('## SEO / GEO Audit');
    expect(getTextBlocks(runSeoGeoRes)[0]).toContain('crawl/ssr-content-parity');
    expect(runSeoGeoRes.structuredContent).toMatchObject({ resolvedTab: RESOLVED_TAB });

    const runSeoGeoOverrideRes = await invokeTool('inquest_run_seo_geo', {
      tabId: 7,
      environmentMode: 'prod',
      includeNetworkProbes: false,
      resetBaseline: true,
      includeSourceHints: true,
      format: 'markdown',
    });

    expect(runSeoGeoOverrideRes.isError).not.toBe(true);
    expect(getTextBlocks(runSeoGeoOverrideRes)).toHaveLength(1);
    expect(getTextBlocks(runSeoGeoOverrideRes)[0]).toContain('## SEO / GEO Audit');

    const getSeoGeoRes = await invokeTool('inquest_get_seo_geo_report', { tabId: 7 });

    expect(getSeoGeoRes.isError).not.toBe(true);
    expect(getTextBlocks(getSeoGeoRes)).toHaveLength(2);
    expect(getTextBlocks(getSeoGeoRes)[0]).toContain('## AI SEO / GEO Advice');
    expect(getTextBlocks(getSeoGeoRes)[0]).toContain('Pre-render primary content');

    const getSeoGeoNoAiRes = await invokeTool('inquest_get_seo_geo_report', {
      tabId: 7,
      includeAiAdvice: false,
      format: 'markdown',
    });

    expect(getSeoGeoNoAiRes.isError).not.toBe(true);
    expect(getTextBlocks(getSeoGeoNoAiRes)).toHaveLength(1);
    expect(getTextBlocks(getSeoGeoNoAiRes)[0]).toContain('## SEO / GEO Audit');
    expect(getTextBlocks(getSeoGeoNoAiRes)[0]).not.toContain('## AI SEO / GEO Advice');

    expect(calls.map((c) => [c.method, c.timeoutMs])).toEqual([
      ['list_tabs', 15_000],
      ['get_page_state', 15_000],
      ['run_inquest', 30_000],
      ['run_inquest', 30_000],
      ['get_dossier', 15_000],
      ['probe_element', 30_000],
      ['capture_viewport', 30_000],
      ['focus_target', 15_000],
      ['clear_overlay', 15_000],
      ['preview_theme', 30_000],
      ['restore_theme', 15_000],
      ['get_design_spec', 15_000],
      ['set_design_spec', 15_000],
      ['get_review_notes', 15_000],
      ['resolve_review_notes', 15_000],
      ['run_seo_geo', 30_000],
      ['run_seo_geo', 30_000],
      ['get_seo_geo_report', 15_000],
      ['get_seo_geo_report', 15_000],
    ]);

    expect(calls[1]?.params).toEqual({ tabId: 7, includeAiCritique: false });

    expect(calls[2]?.method).toBe('run_inquest');
    expect(calls[2]?.method).not.toBe('run');

    expect(calls[2]?.params).toEqual({
      tabId: 7,
      ruleGroups: ['hard-defects', 'design-drift', 'slop'],
      includeDossier: true,
      showOverlay: false,
      includeDiff: true,
      resetBaseline: false,
      includeSourceHints: true,
    });

    expect(calls[5]?.params).toEqual({
      tabId: 7,
      detail: 'full',
      highlight: true,
      includeSourceHints: true,
    });

    expect('selector' in (calls[5]?.params ?? {})).toBe(false);

    expect(calls[8]?.params).toEqual({ tabId: 7, clearNotes: false });

    expect(calls[9]?.params).toEqual({
      tabId: 7,
      presetId: 'warm-editorial',
      patch: {
        name: 'Warm Slate',
        targetMode: 'light',
        rationale: 'Raise body contrast.',
        roles: { accent: '#0f5c4d' },
      },
      comparingOriginal: true,
    });

    expect(calls[12]?.params).toEqual({
      tabId: 7,
      rawText: '# DESIGN.md\n- #faf9f6',
      format: 'design-md',
    });

    expect(calls[13]?.params).toEqual({ tabId: 7, status: 'all' });

    expect(calls[14]?.params).toEqual({
      tabId: 7,
      noteIds: ['note-1'],
      resolutionNote: 'Adjusted padding.',
      status: 'resolved',
    });

    expect(calls[15]?.params).toEqual({
      tabId: 7,
      environmentMode: 'auto',
      includeNetworkProbes: true,
      resetBaseline: false,
    });

    expect('includeSourceHints' in (calls[15]?.params ?? {})).toBe(false);

    expect(calls[16]?.params).toEqual({
      tabId: 7,
      environmentMode: 'prod',
      includeNetworkProbes: false,
      resetBaseline: true,
      includeSourceHints: true,
    });

    expect(calls[17]?.params).toEqual({ tabId: 7, includeAiAdvice: true });
    expect(calls[18]?.params).toEqual({ tabId: 7, includeAiAdvice: false });
  });

  it('guides callers to run inquest_run_seo_geo when no cached SEO/GEO report exists', async () => {
    const { invokeTool } = await connectTestClient(() => ({
      ok: true,
      data: {
        report: null,
        aiAdvice: null,
        resolvedTab: RESOLVED_TAB,
      } satisfies SeoGeoGetReportRpcResult,
    }));

    const res = await invokeTool('inquest_get_seo_geo_report', { tabId: 7, format: 'markdown' });

    expect(res.isError).not.toBe(true);
    expect(getTextBlocks(res).join('\n')).toContain('inquest_run_seo_geo');
  });

  it('renders SEO/GEO as none in page state when seoGeoSummary is null', async () => {
    const { invokeTool } = await connectTestClient(() => ({
      ok: true,
      data: { state: createIdlePageJudgeState(), resolvedTab: RESOLVED_TAB },
    }));

    const res = await invokeTool('inquest_get_page_state', { tabId: 7, format: 'markdown' });

    expect(getTextBlocks(res).join('\n')).toContain('- **SEO/GEO:** none');
  });

  it('rejects inquest_focus_target with neither or both of findingId and selector', async () => {
    const { calls, invokeTool } = await connectTestClient(() => ({ ok: true, data: {} }));

    const neither = await invokeTool('inquest_focus_target', { tabId: 7 });

    const both = await invokeTool('inquest_focus_target', {
      tabId: 7,
      findingId: 'f-1',
      selector: '#hero',
    });

    expect(neither.isError).toBe(true);
    expect(both.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it('enforces mutual exclusivity on inquest_set_design_spec modes', async () => {
    const { calls, invokeTool } = await connectTestClient(() => ({ ok: true, data: {} }));

    const none = await invokeTool('inquest_set_design_spec', { tabId: 7 });

    const falseOnly = await invokeTool('inquest_set_design_spec', {
      tabId: 7,
      lockCurrentPage: false,
    });

    const specAndRaw = await invokeTool('inquest_set_design_spec', {
      tabId: 7,
      spec: { name: 'A', source: 'manual-json' },
      rawText: '- #ffffff',
    });

    const lockAndClear = await invokeTool('inquest_set_design_spec', {
      tabId: 7,
      lockCurrentPage: true,
      clear: true,
    });

    expect(none.isError).toBe(true);
    expect(falseOnly.isError).toBe(true);
    expect(specAndRaw.isError).toBe(true);
    expect(lockAndClear.isError).toBe(true);

    for (const res of [none, falseOnly, specAndRaw, lockAndClear]) {
      expect(getTextBlocks(res).join('\n')).toContain('Provide exactly one of spec, rawText');
    }

    expect(calls).toHaveLength(0);
  });

  it('maps RPC errors to actionable isError results without leaking secrets', async () => {
    const cases: Array<{
      error: McpRpcError;
      expectedTexts: string[];
      forbiddenTexts?: string[];
    }> = [
      {
        error: {
          code: 'AMBIGUOUS_TARGET_TAB',
          message: 'Multiple authorized tabs.',
          details: { candidates: [{ tabId: 3, title: 'App A', url: 'http://localhost:3000' }] },
        },
        expectedTexts: ['AMBIGUOUS_TARGET_TAB', 'tabId', 'http://localhost:3000'],
      },
      {
        error: { code: 'TAB_NOT_ACTIVE', message: 'Background tab.' },
        expectedTexts: ['TAB_NOT_ACTIVE', 'active'],
      },
      {
        error: { code: 'NO_PINNED_PROBE', message: 'No pinned element.' },
        expectedTexts: ['NO_PINNED_PROBE', 'selector'],
      },
      {
        error: { code: 'ORIGIN_NOT_ALLOWED', message: 'Origin rejected.' },
        expectedTexts: ['ORIGIN_NOT_ALLOWED', 'Allow Agent'],
      },
      {
        error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Extension offline.' },
        expectedTexts: ['EXTENSION_NOT_CONNECTED', '#mcp', 'auto-pair'],
        forbiddenTexts: ['~/.inquest/mcp-bridge.json', '~/.judex/mcp-bridge.json', 'Copy'],
      },
      {
        error: { code: 'AUTH_FAILED', message: 'Token mismatch.' },
        expectedTexts: ['AUTH_FAILED', 'Re-pair', '--reset-pairing'],
        forbiddenTexts: [
          '~/.inquest/mcp-bridge.json',
          '~/.judex/mcp-bridge.json',
          'Copy',
          'INQUEST_MCP_TOKEN',
          'JUDEX_MCP_TOKEN',
        ],
      },
      {
        error: { code: 'PAIRING_LOCKED', message: 'Already paired.' },
        expectedTexts: ['PAIRING_LOCKED', '--reset-pairing'],
        forbiddenTexts: ['~/.inquest/mcp-bridge.json', '~/.judex/mcp-bridge.json'],
      },
      {
        error: { code: 'EXECUTION_FAILED', message: 'Unknown MCP method: get_design_spec' },
        expectedTexts: ['Unknown MCP method', 'Upgrade', 'Chrome extension'],
      },
      {
        error: { code: 'EXECUTION_FAILED', message: 'Invalid ruleGroups parameter.' },
        expectedTexts: ['Invalid ruleGroups parameter', 'Upgrade', 'Chrome extension'],
      },
      {
        error: { code: 'EXECUTION_FAILED', message: 'Unknown MCP method: run_seo_geo' },
        expectedTexts: ['Unknown MCP method: run_seo_geo', 'Upgrade', '0.3.0'],
      },
      {
        error: {
          code: 'EXECUTION_FAILED',
          message: 'Capability seo-geo is not supported by connected extension.',
        },
        expectedTexts: ['seo-geo', 'Upgrade', '0.3.0'],
      },
      {
        error: {
          code: 'PRO_REQUIRED',
          message: 'Sign in to start your free trial for SEO/GEO auditing.',
          details: {
            feature: 'seoGeo',
            reason: 'sign_in_for_trial',
            upgradeUrl: 'https://id.judexlabs.com/billing?product=inquest&source=inquest-extension',
          },
        },
        expectedTexts: [
          'PRO_REQUIRED',
          'seoGeo',
          'sign_in_for_trial',
          'https://id.judexlabs.com/billing?product=inquest&source=inquest-extension',
          'Do not retry',
        ],
      },
    ];

    let index = 0;

    const { invokeTool } = await connectTestClient(() => {
      const current = cases[index]!;

      index += 1;

      return { ok: false, error: current.error };
    });

    for (const item of cases) {
      const res = await invokeTool('inquest_get_page_state', {});

      const text = getTextBlocks(res).join('\n');

      expect(res.isError).toBe(true);

      for (const expected of item.expectedTexts) {
        expect(text).toContain(expected);
      }

      for (const forbidden of item.forbiddenTexts ?? []) {
        expect(text).not.toContain(forbidden);
      }
    }
  });
});
