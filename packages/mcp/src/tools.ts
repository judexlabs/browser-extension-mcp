import {
  ALL_RULE_GROUPS,
  type ElementProbeRpcResult,
  type McpCaptureViewportResult,
  type McpResolvedTab,
  type McpRpcMethod,
  type McpTabSummary,
  type PageDossier,
  type PageJudgeState,
  type ThemePreviewRpcResult,
  type ThemePreviewState,
  type Verdict,
} from '@judexlabs/browser-extension-protocol';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { BridgeTransport } from './election.ts';
import {
  formatInquestOrDossierMarkdown,
  formatPageStateMarkdown,
  formatProbeMarkdown,
  formatRpcError,
  formatTabsMarkdown,
  formatThemePreviewMarkdown,
} from './formatters.ts';

type OutputFormat = 'json' | 'markdown' | 'both';

type RpcInvoker = Pick<BridgeTransport, 'invoke'>;

const FAST_TIMEOUT_MS = 15_000;
const HEAVY_TIMEOUT_MS = 30_000;

const tabIdSchema = z.number().int().positive().optional();
const outputFormatSchema = z.enum(['json', 'markdown', 'both']).default('both');

const partialRolesSchema = z.object({
  canvas: z.string().min(1).optional(),
  surface: z.string().min(1).optional(),
  surfaceSubtle: z.string().min(1).optional(),
  textPrimary: z.string().min(1).optional(),
  textMuted: z.string().min(1).optional(),
  border: z.string().min(1).optional(),
  accent: z.string().min(1).optional(),
  accentText: z.string().min(1).optional(),
});

const partialThemePatchSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().min(1),
  targetMode: z.enum(['light', 'dark']),
  rationale: z.string(),
  roles: partialRolesSchema,
  tokenOverrides: z.record(z.string(), z.string()).optional(),
});

const focusTargetSchema = z
  .object({
    tabId: tabIdSchema,
    findingId: z.string().min(1).optional(),
    selector: z.string().min(1).optional(),
  })
  .refine((value) => (value.findingId !== undefined) !== (value.selector !== undefined), {
    message: 'Provide exactly one of findingId or selector.',
  });

function errorResult(message: string) {
  return {
    content: [{ type: 'text', text: message }],
    isError: true,
  } satisfies CallToolResult;
}

function buildTextResult(
  markdown: string,
  data: unknown,
  format: OutputFormat,
  structuredContent?: Record<string, unknown>,
) {
  const content: CallToolResult['content'] = [];

  if (format === 'markdown' || format === 'both') {
    content.push({ type: 'text', text: markdown });
  }

  if (format === 'json' || format === 'both') {
    content.push({ type: 'text', text: JSON.stringify(data, null, 2) });
  }

  const structured =
    structuredContent ??
    (typeof data === 'object' && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : undefined);

  if (format !== 'markdown' && structured !== undefined) {
    return { content, structuredContent: structured } satisfies CallToolResult;
  }

  return { content } satisfies CallToolResult;
}

async function callBridge<T>(
  transport: RpcInvoker,
  method: McpRpcMethod,
  params: Record<string, unknown> | undefined,
  timeoutMs: number,
  formatSuccess: (data: T) => CallToolResult,
) {
  try {
    const result = await transport.invoke(method, params, timeoutMs);

    if (!result.ok) {
      return errorResult(formatRpcError(result.error));
    }

    return formatSuccess(result.data as T);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unexpected bridge error.';

    return errorResult(formatRpcError({ code: 'EXECUTION_FAILED', message }));
  }
}

function tabParam(tabId: number | undefined) {
  return (tabId === undefined ? {} : { tabId }) satisfies Record<string, unknown>;
}

export function registerJudexTools(server: McpServer, transport: RpcInvoker) {
  server.registerTool(
    'judex_list_tabs',
    {
      description: 'List authorized inspectable browser tabs (localhost and allowlisted origins).',
      inputSchema: {},
    },
    async () =>
      await callBridge<McpTabSummary[]>(
        transport,
        'list_tabs',
        undefined,
        FAST_TIMEOUT_MS,
        (tabs) => buildTextResult(formatTabsMarkdown(tabs), tabs, 'both', { tabs }),
      ),
  );

  server.registerTool(
    'judex_get_page_state',
    {
      description:
        'Read cached Judex state for a tab (probe, verdict summary, dossier readiness, theme preview, optional AI critique).',
      inputSchema: {
        tabId: tabIdSchema,
        includeAiCritique: z.boolean().default(true),
        format: outputFormatSchema,
      },
    },
    async ({ tabId, includeAiCritique, format }) =>
      await callBridge<{ state: PageJudgeState; resolvedTab: McpResolvedTab }>(
        transport,
        'get_page_state',
        { ...tabParam(tabId), includeAiCritique },
        FAST_TIMEOUT_MS,
        (data) =>
          buildTextResult(formatPageStateMarkdown(data.state, data.resolvedTab), data, format),
      ),
  );

  server.registerTool(
    'judex_run_inquest',
    {
      description:
        'Run deterministic Judex visual/layout/contrast inquest on a tab and return Verdict plus optional PageDossier.',
      inputSchema: {
        tabId: tabIdSchema,
        ruleGroups: z.array(z.enum(ALL_RULE_GROUPS)).optional(),
        includeDossier: z.boolean().default(true),
        showOverlay: z.boolean().default(true),
        format: outputFormatSchema,
      },
    },
    async ({ tabId, ruleGroups, includeDossier, showOverlay, format }) =>
      await callBridge<{
        verdict: Verdict;
        dossier?: PageDossier | null;
        resolvedTab: McpResolvedTab;
      }>(
        transport,
        'run_inquest',
        {
          ...tabParam(tabId),
          ...(ruleGroups === undefined ? {} : { ruleGroups }),
          includeDossier,
          showOverlay,
        },
        HEAVY_TIMEOUT_MS,
        (data) =>
          buildTextResult(
            formatInquestOrDossierMarkdown({
              resolvedTab: data.resolvedTab,
              verdict: data.verdict,
              dossier: data.dossier ?? null,
            }),
            data,
            format,
          ),
      ),
  );

  server.registerTool(
    'judex_get_dossier',
    {
      description:
        'Retrieve or extract the structured PageDossier (palette, :root tokens, typography, regions, interaction patterns).',
      inputSchema: {
        tabId: tabIdSchema,
        format: outputFormatSchema,
      },
    },
    async ({ tabId, format }) =>
      await callBridge<{
        routeKey: string;
        url: string;
        dossier: PageDossier;
        findings: unknown[];
        resolvedTab: McpResolvedTab;
      }>(transport, 'get_dossier', tabParam(tabId), FAST_TIMEOUT_MS, (data) =>
        buildTextResult(
          formatInquestOrDossierMarkdown({
            resolvedTab: data.resolvedTab,
            dossier: data.dossier,
          }),
          data,
          format,
        ),
      ),
  );

  server.registerTool(
    'judex_probe_element',
    {
      description:
        'Inspect the live pinned Probe element (when selector is omitted) or a CSS selector, with optional distance measurement and highlight.',
      inputSchema: {
        tabId: tabIdSchema,
        selector: z.string().min(1).optional(),
        compareToSelector: z.string().min(1).optional(),
        detail: z.enum(['summary', 'full']).default('full'),
        highlight: z.boolean().default(false),
        format: outputFormatSchema,
      },
    },
    async ({ tabId, selector, compareToSelector, detail, highlight, format }) =>
      await callBridge<ElementProbeRpcResult & { resolvedTab: McpResolvedTab }>(
        transport,
        'probe_element',
        {
          ...tabParam(tabId),
          ...(selector === undefined ? {} : { selector }),
          ...(compareToSelector === undefined ? {} : { compareToSelector }),
          detail,
          highlight,
        },
        HEAVY_TIMEOUT_MS,
        (data) => buildTextResult(formatProbeMarkdown(data, data.resolvedTab), data, format),
      ),
  );

  server.registerTool(
    'judex_capture_viewport',
    {
      description:
        'Capture the visible viewport of an active authorized tab as a JPEG image (hiding overlays by default).',
      inputSchema: {
        tabId: tabIdSchema,
        includeOverlays: z.boolean().default(false),
      },
    },
    async ({ tabId, includeOverlays }) =>
      await callBridge<McpCaptureViewportResult>(
        transport,
        'capture_viewport',
        { ...tabParam(tabId), includeOverlays },
        HEAVY_TIMEOUT_MS,
        (data) => {
          const { viewport, resolvedTab } = data;

          const metadataText = [
            `Captured tab \`${resolvedTab.tabId}\` (${resolvedTab.title || '(untitled)'} — ${resolvedTab.url}).`,
            `Viewport: ${viewport.width}×${viewport.height}px (DPR ${viewport.devicePixelRatio}, scroll ${viewport.scrollX},${viewport.scrollY}), includeOverlays=${String(data.includeOverlays)}.`,
          ].join('\n');

          return {
            content: [
              { type: 'image', mimeType: data.mimeType, data: data.imageBase64 },
              { type: 'text', text: metadataText },
            ],
            structuredContent: {
              mimeType: data.mimeType,
              viewport,
              includeOverlays: data.includeOverlays,
              resolvedTab,
            },
          };
        },
      ),
  );

  server.registerTool(
    'judex_focus_target',
    {
      description:
        'Scroll to and highlight a single findingId or CSS selector on the target tab (provide exactly one).',
      inputSchema: focusTargetSchema,
    },
    async ({ tabId, findingId, selector }) =>
      await callBridge<{ focused: boolean; resolvedTab: McpResolvedTab }>(
        transport,
        'focus_target',
        {
          ...tabParam(tabId),
          ...(findingId === undefined ? {} : { findingId }),
          ...(selector === undefined ? {} : { selector }),
        },
        FAST_TIMEOUT_MS,
        (data) => {
          const target =
            findingId !== undefined ? `finding \`${findingId}\`` : `selector \`${selector}\``;

          const text = data.focused
            ? `Focused ${target} on tab \`${data.resolvedTab.tabId}\`.`
            : `Could not focus ${target} on tab \`${data.resolvedTab.tabId}\`.`;

          return { content: [{ type: 'text', text }], structuredContent: data };
        },
      ),
  );

  server.registerTool(
    'judex_clear_overlay',
    {
      description:
        'Clear inquest overlays, selector highlights, active Probe session, and temporary theme preview on a tab.',
      inputSchema: { tabId: tabIdSchema },
    },
    async ({ tabId }) =>
      await callBridge<{ cleared: boolean; resolvedTab: McpResolvedTab }>(
        transport,
        'clear_overlay',
        tabParam(tabId),
        FAST_TIMEOUT_MS,
        (data) => ({
          content: [
            { type: 'text', text: `Cleared Judex overlay on tab \`${data.resolvedTab.tabId}\`.` },
          ],
          structuredContent: data,
        }),
      ),
  );

  server.registerTool(
    'judex_preview_theme',
    {
      description:
        'Preview a presetId, partial WCAG-guarded theme patch, or toggle comparingOriginal on a tab and return :root CSS.',
      inputSchema: {
        tabId: tabIdSchema,
        presetId: z.string().min(1).optional(),
        patch: partialThemePatchSchema.optional(),
        comparingOriginal: z.boolean().optional(),
      },
    },
    async ({ tabId, presetId, patch, comparingOriginal }) =>
      await callBridge<ThemePreviewRpcResult & { resolvedTab: McpResolvedTab }>(
        transport,
        'preview_theme',
        {
          ...tabParam(tabId),
          ...(presetId === undefined ? {} : { presetId }),
          ...(patch === undefined ? {} : { patch }),
          ...(comparingOriginal === undefined ? {} : { comparingOriginal }),
        },
        HEAVY_TIMEOUT_MS,
        (data) => {
          const wcagAdjusted = data.state.activePatch?.wcagAdjusted === true;
          const wcagNotes = data.state.activePatch?.wcagNotes ?? [];

          return buildTextResult(formatThemePreviewMarkdown(data, data.resolvedTab), data, 'both', {
            ...data,
            wcagAdjusted,
            wcagNotes,
          });
        },
      ),
  );

  server.registerTool(
    'judex_restore_theme',
    {
      description:
        'Remove the active Judex theme preview stylesheet and attributes from the target tab.',
      inputSchema: { tabId: tabIdSchema },
    },
    async ({ tabId }) =>
      await callBridge<{ state: ThemePreviewState; resolvedTab: McpResolvedTab }>(
        transport,
        'restore_theme',
        tabParam(tabId),
        FAST_TIMEOUT_MS,
        (data) => ({
          content: [
            { type: 'text', text: `Restored original theme on tab \`${data.resolvedTab.tabId}\`.` },
          ],
          structuredContent: data,
        }),
      ),
  );
}
