import type { SeoGeoGetReportRpcResult, SeoGeoRunRpcResult } from '@judexlabs/inquest-protocol';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { formatSeoGeoGetReportMarkdown, formatSeoGeoRunMarkdown } from '../formatters-seo-geo.ts';
import {
  buildTextResult,
  callBridge,
  tabParam,
  TOOL_TIMEOUT_MS,
  type RpcInvoker,
} from './helpers.ts';
import { outputFormatSchema, seoGeoEnvironmentModeSchema, tabIdSchema } from './schemas.ts';

export function registerSeoGeoTools(server: McpServer, transport: RpcInvoker) {
  server.registerTool(
    'inquest_run_seo_geo',
    {
      description:
        'Run deterministic SEO/GEO audit on a tab with optional same-origin anonymous network probes, environment mode (auto/dev/prod), baseline diff, and source hints.',
      inputSchema: {
        tabId: tabIdSchema,
        environmentMode: seoGeoEnvironmentModeSchema,
        includeNetworkProbes: z.boolean().default(true),
        resetBaseline: z.boolean().default(false),
        includeSourceHints: z.boolean().optional(),
        format: outputFormatSchema,
      },
    },
    async ({
      tabId,
      environmentMode,
      includeNetworkProbes,
      resetBaseline,
      includeSourceHints,
      format,
    }) =>
      await callBridge<SeoGeoRunRpcResult>(
        transport,
        'run_seo_geo',
        {
          ...tabParam(tabId),
          environmentMode,
          includeNetworkProbes,
          resetBaseline,
          ...(includeSourceHints === undefined ? {} : { includeSourceHints }),
        },
        TOOL_TIMEOUT_MS.heavy,
        (data) => buildTextResult(formatSeoGeoRunMarkdown(data), data, format),
      ),
  );

  server.registerTool(
    'inquest_get_seo_geo_report',
    {
      description:
        'Retrieve the cached SEO/GEO audit report (and optional AI optimization advice) for a tab without re-running network probes.',
      inputSchema: {
        tabId: tabIdSchema,
        includeAiAdvice: z.boolean().default(true),
        format: outputFormatSchema,
      },
    },
    async ({ tabId, includeAiAdvice, format }) =>
      await callBridge<SeoGeoGetReportRpcResult>(
        transport,
        'get_seo_geo_report',
        { ...tabParam(tabId), includeAiAdvice },
        TOOL_TIMEOUT_MS.fast,
        (data) => buildTextResult(formatSeoGeoGetReportMarkdown(data), data, format),
      ),
  );
}
