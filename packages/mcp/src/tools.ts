import {
  ALL_RULE_GROUPS,
  type ElementProbeRpcResult,
  type McpCaptureViewportResult,
  type McpResolvedTab,
  type McpTabSummary,
  type PageDossier,
  type PageJudgeState,
  type ThemePreviewRpcResult,
  type ThemePreviewState,
  type Verdict,
} from '@judexlabs/inquest-protocol';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  formatInquestOrDossierMarkdown,
  formatPageStateMarkdown,
  formatProbeMarkdown,
  formatTabsMarkdown,
  formatThemePreviewMarkdown,
} from './formatters.ts';
import { registerDesignReviewTools } from './tools/design-review.ts';
import { registerSeoGeoTools } from './tools/seo-geo.ts';
import {
  buildTextResult,
  callBridge,
  tabParam,
  TOOL_TIMEOUT_MS,
  type RpcInvoker,
} from './tools/helpers.ts';
import {
  focusTargetSchema,
  outputFormatSchema,
  partialThemePatchSchema,
  tabIdSchema,
} from './tools/schemas.ts';

export function registerInquestTools(server: McpServer, transport: RpcInvoker) {
  server.registerTool(
    'inquest_list_tabs',
    {
      description: 'List authorized inspectable browser tabs (localhost and allowlisted origins).',
      inputSchema: {},
    },
    async () =>
      await callBridge<McpTabSummary[]>(
        transport,
        'list_tabs',
        undefined,
        TOOL_TIMEOUT_MS.fast,
        (tabs) => buildTextResult(formatTabsMarkdown(tabs), tabs, 'both', { tabs }),
      ),
  );

  server.registerTool(
    'inquest_get_page_state',
    {
      description:
        'Read cached Inquest state for a tab (probe, verdict summary, dossier readiness, design spec summary, review notes summary, theme preview, optional AI critique).',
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
        TOOL_TIMEOUT_MS.fast,
        (data) =>
          buildTextResult(formatPageStateMarkdown(data.state, data.resolvedTab), data, format),
      ),
  );

  server.registerTool(
    'inquest_run',
    {
      description:
        'Run deterministic Inquest visual/layout/contrast/design-drift/slop inquest on a tab and return Verdict (with optional baseline diff and source hints) plus optional PageDossier.',
      inputSchema: {
        tabId: tabIdSchema,
        ruleGroups: z.array(z.enum(ALL_RULE_GROUPS)).optional(),
        includeDossier: z.boolean().default(true),
        showOverlay: z.boolean().default(true),
        includeDiff: z.boolean().optional(),
        resetBaseline: z.boolean().optional(),
        includeSourceHints: z.boolean().optional(),
        format: outputFormatSchema,
      },
    },
    async ({
      tabId,
      ruleGroups,
      includeDossier,
      showOverlay,
      includeDiff,
      resetBaseline,
      includeSourceHints,
      format,
    }) =>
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
          ...(includeDiff === undefined ? {} : { includeDiff }),
          ...(resetBaseline === undefined ? {} : { resetBaseline }),
          ...(includeSourceHints === undefined ? {} : { includeSourceHints }),
        },
        TOOL_TIMEOUT_MS.heavy,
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
    'inquest_get_dossier',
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
      }>(transport, 'get_dossier', tabParam(tabId), TOOL_TIMEOUT_MS.fast, (data) =>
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
    'inquest_probe_element',
    {
      description:
        'Inspect the live pinned Probe element (when selector is omitted) or a CSS selector, with optional distance measurement, component source hints, and highlight.',
      inputSchema: {
        tabId: tabIdSchema,
        selector: z.string().min(1).optional(),
        compareToSelector: z.string().min(1).optional(),
        detail: z.enum(['summary', 'full']).default('full'),
        highlight: z.boolean().default(false),
        includeSourceHints: z.boolean().optional(),
        format: outputFormatSchema,
      },
    },
    async ({ tabId, selector, compareToSelector, detail, highlight, includeSourceHints, format }) =>
      await callBridge<ElementProbeRpcResult & { resolvedTab: McpResolvedTab }>(
        transport,
        'probe_element',
        {
          ...tabParam(tabId),
          ...(selector === undefined ? {} : { selector }),
          ...(compareToSelector === undefined ? {} : { compareToSelector }),
          detail,
          highlight,
          ...(includeSourceHints === undefined ? {} : { includeSourceHints }),
        },
        TOOL_TIMEOUT_MS.heavy,
        (data) => buildTextResult(formatProbeMarkdown(data, data.resolvedTab), data, format),
      ),
  );

  server.registerTool(
    'inquest_capture_viewport',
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
        TOOL_TIMEOUT_MS.heavy,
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
    'inquest_focus_target',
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
        TOOL_TIMEOUT_MS.fast,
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
    'inquest_clear_overlay',
    {
      description:
        'Clear inquest overlays, selector highlights, active Probe session, and temporary theme preview on a tab (preserves Review Notes unless clearNotes: true).',
      inputSchema: {
        tabId: tabIdSchema,
        clearNotes: z.boolean().default(false),
      },
    },
    async ({ tabId, clearNotes }) =>
      await callBridge<{ cleared: boolean; resolvedTab: McpResolvedTab }>(
        transport,
        'clear_overlay',
        { ...tabParam(tabId), clearNotes },
        TOOL_TIMEOUT_MS.fast,
        (data) => ({
          content: [
            { type: 'text', text: `Cleared Inquest overlay on tab \`${data.resolvedTab.tabId}\`.` },
          ],
          structuredContent: data,
        }),
      ),
  );

  server.registerTool(
    'inquest_preview_theme',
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
        TOOL_TIMEOUT_MS.heavy,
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
    'inquest_restore_theme',
    {
      description:
        'Remove the active Inquest theme preview stylesheet and attributes from the target tab.',
      inputSchema: { tabId: tabIdSchema },
    },
    async ({ tabId }) =>
      await callBridge<{ state: ThemePreviewState; resolvedTab: McpResolvedTab }>(
        transport,
        'restore_theme',
        tabParam(tabId),
        TOOL_TIMEOUT_MS.fast,
        (data) => ({
          content: [
            { type: 'text', text: `Restored original theme on tab \`${data.resolvedTab.tabId}\`.` },
          ],
          structuredContent: data,
        }),
      ),
  );

  registerDesignReviewTools(server, transport);

  registerSeoGeoTools(server, transport);
}
