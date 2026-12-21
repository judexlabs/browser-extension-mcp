import {
  DOSSIER_SCHEMA_VERSION,
  PROBE_SCHEMA_VERSION,
  THEME_PATCH_SCHEMA_VERSION,
  VERDICT_SCHEMA_VERSION,
  createIdlePageJudgeState,
  type ElementDistance,
  type ElementProbe,
  type McpResolvedTab,
  type McpRpcError,
  type McpRpcMethod,
  type McpTabSummary,
  type PageDossier,
  type ThemePreviewRpcResult,
  type Verdict,
} from '@judexlabs/browser-extension-protocol';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import type { BridgeRpcResult } from './hub.ts';
import { createJudexMcpServer } from './server.ts';

const EXPECTED_TOOLS = [
  'judex_capture_viewport',
  'judex_clear_overlay',
  'judex_focus_target',
  'judex_get_dossier',
  'judex_get_page_state',
  'judex_list_tabs',
  'judex_preview_theme',
  'judex_probe_element',
  'judex_restore_theme',
  'judex_run_inquest',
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

  const server = createJudexMcpServer(transport);
  const client = new Client({ name: 'judex-test-client', version: '0.1.0' });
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

describe('Judex MCP tools', () => {
  it('lists the exact 10 judex_* tools and exposes 06B Meridian Split serverInfo metadata', async () => {
    const { client } = await connectTestClient(() => ({ ok: true, data: [] }));

    const serverInfo = client.getServerVersion();

    expect(serverInfo?.name).toBe('judex');
    expect(serverInfo?.title).toBe('Judex');
    expect(serverInfo?.websiteUrl).toBe('https://github.com/judexlabs/browser-extension-mcp');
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

  it('forwards all 10 tools with expected RPC method names, timeouts, and payloads', async () => {
    const pageState = {
      ...createIdlePageJudgeState(),
      overlayActive: true,
      verdict: SAMPLE_VERDICT,
      dossier: SAMPLE_DOSSIER,
    };

    const { calls, invokeTool } = await connectTestClient((method) => {
      switch (method) {
        case 'list_tabs':
          return { ok: true, data: SAMPLE_TABS };
        case 'get_page_state':
          return { ok: true, data: { state: pageState, resolvedTab: RESOLVED_TAB } };
        case 'run_inquest':
          return {
            ok: true,
            data: { verdict: SAMPLE_VERDICT, dossier: SAMPLE_DOSSIER, resolvedTab: RESOLVED_TAB },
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
      }
    });

    const tabsRes = await invokeTool('judex_list_tabs', {});

    expect(tabsRes.isError).not.toBe(true);
    expect(getTextBlocks(tabsRes).join('\n')).toContain('http://localhost:5173/dashboard');
    expect(tabsRes.structuredContent).toEqual({ tabs: SAMPLE_TABS });

    const stateBoth = await invokeTool('judex_get_page_state', {
      tabId: 7,
      includeAiCritique: false,
    });

    expect(getTextBlocks(stateBoth)).toHaveLength(2);
    expect(stateBoth.structuredContent).toMatchObject({ resolvedTab: RESOLVED_TAB });

    const inquestMd = await invokeTool('judex_run_inquest', {
      tabId: 7,
      ruleGroups: ['hard-defects'],
      showOverlay: false,
      format: 'markdown',
    });

    expect(getTextBlocks(inquestMd)).toHaveLength(1);
    expect(getTextBlocks(inquestMd)[0]).toContain('## Page Dossier');
    expect(getTextBlocks(inquestMd)[0]).toContain('layout/horizontal-overflow');

    const dossierJson = await invokeTool('judex_get_dossier', { tabId: 7, format: 'json' });

    expect(getTextBlocks(dossierJson)).toHaveLength(1);

    expect(JSON.parse(getTextBlocks(dossierJson)[0] ?? '{}')).toMatchObject({
      resolvedTab: RESOLVED_TAB,
    });

    const probeRes = await invokeTool('judex_probe_element', {
      tabId: 7,
      highlight: true,
      format: 'both',
    });

    expect(getTextBlocks(probeRes)).toHaveLength(2);
    expect(getTextBlocks(probeRes)[0]).toContain('#save-btn');
    expect(getTextBlocks(probeRes)[0]).toContain('16px');

    const captureRes = await invokeTool('judex_capture_viewport', { tabId: 7 });

    expect(captureRes.content[0]).toEqual({ type: 'image', mimeType: 'image/jpeg', data: 'AAAA' });

    const captureText = getTextBlocks(captureRes).join('\n');

    expect(captureText).toContain('1280×720');
    expect(captureText).not.toContain('AAAA');

    await invokeTool('judex_focus_target', { tabId: 7, findingId: 'f-1' });

    await invokeTool('judex_clear_overlay', { tabId: 7 });

    const previewRes = await invokeTool('judex_preview_theme', {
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

    await invokeTool('judex_restore_theme', { tabId: 7 });

    expect(calls.map((c) => [c.method, c.timeoutMs])).toEqual([
      ['list_tabs', 15_000],
      ['get_page_state', 15_000],
      ['run_inquest', 30_000],
      ['get_dossier', 15_000],
      ['probe_element', 30_000],
      ['capture_viewport', 30_000],
      ['focus_target', 15_000],
      ['clear_overlay', 15_000],
      ['preview_theme', 30_000],
      ['restore_theme', 15_000],
    ]);

    expect(calls[1]?.params).toEqual({ tabId: 7, includeAiCritique: false });

    expect(calls[2]?.params).toEqual({
      tabId: 7,
      ruleGroups: ['hard-defects'],
      includeDossier: true,
      showOverlay: false,
    });

    expect(calls[4]?.params).toEqual({ tabId: 7, detail: 'full', highlight: true });
    expect('selector' in (calls[4]?.params ?? {})).toBe(false);

    expect(calls[8]?.params).toEqual({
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
  });

  it('rejects judex_focus_target with neither or both of findingId and selector', async () => {
    const { calls, invokeTool } = await connectTestClient(() => ({ ok: true, data: {} }));

    const neither = await invokeTool('judex_focus_target', { tabId: 7 });

    const both = await invokeTool('judex_focus_target', {
      tabId: 7,
      findingId: 'f-1',
      selector: '#hero',
    });

    expect(neither.isError).toBe(true);
    expect(both.isError).toBe(true);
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
        forbiddenTexts: ['~/.judex/mcp-bridge.json', 'Copy'],
      },
      {
        error: { code: 'AUTH_FAILED', message: 'Token mismatch.' },
        expectedTexts: ['AUTH_FAILED', 'Re-pair', '--reset-pairing'],
        forbiddenTexts: ['~/.judex/mcp-bridge.json', 'Copy', 'JUDEX_MCP_TOKEN'],
      },
      {
        error: { code: 'PAIRING_LOCKED', message: 'Already paired.' },
        expectedTexts: ['PAIRING_LOCKED', '--reset-pairing'],
        forbiddenTexts: ['~/.judex/mcp-bridge.json'],
      },
    ];

    let index = 0;

    const { invokeTool } = await connectTestClient(() => {
      const current = cases[index]!;

      index += 1;

      return { ok: false, error: current.error };
    });

    for (const item of cases) {
      const res = await invokeTool('judex_get_page_state', {});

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
