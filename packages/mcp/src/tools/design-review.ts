import type {
  DesignSpecRpcResult,
  McpResolvedTab,
  ReviewNotesRpcResult,
} from '@judexlabs/browser-extension-protocol';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  formatDesignSpecMarkdown,
  formatReviewNotesMarkdown,
} from '../formatters-design-review.ts';
import {
  buildTextResult,
  callBridge,
  tabParam,
  TOOL_TIMEOUT_MS,
  type RpcInvoker,
} from './helpers.ts';
import { outputFormatSchema, setDesignSpecSchema, tabIdSchema } from './schemas.ts';

export function registerDesignReviewTools(server: McpServer, transport: RpcInvoker) {
  server.registerTool(
    'judex_get_design_spec',
    {
      description:
        'Retrieve the bound DesignSpec contract for the target tab origin (or report auto :root baseline mode).',
      inputSchema: {
        tabId: tabIdSchema,
        format: outputFormatSchema,
      },
    },
    async ({ tabId, format }) =>
      await callBridge<DesignSpecRpcResult & { resolvedTab: McpResolvedTab }>(
        transport,
        'get_design_spec',
        tabParam(tabId),
        TOOL_TIMEOUT_MS.fast,
        (data) => buildTextResult(formatDesignSpecMarkdown(data, data.resolvedTab), data, format),
      ),
  );

  server.registerTool(
    'judex_set_design_spec',
    {
      description:
        'Bind, parse from DESIGN.md/CSS tokens, lock from current page, or clear the DesignSpec contract for the target tab origin (provide exactly one mode).',
      inputSchema: setDesignSpecSchema,
    },
    async ({ tabId, spec, rawText, format, lockCurrentPage, clear }) =>
      await callBridge<DesignSpecRpcResult & { resolvedTab: McpResolvedTab }>(
        transport,
        'set_design_spec',
        {
          ...tabParam(tabId),
          ...(spec === undefined ? {} : { spec }),
          ...(rawText === undefined ? {} : { rawText }),
          ...(format === undefined ? {} : { format }),
          ...(lockCurrentPage === undefined ? {} : { lockCurrentPage }),
          ...(clear === undefined ? {} : { clear }),
        },
        TOOL_TIMEOUT_MS.fast,
        (data) => buildTextResult(formatDesignSpecMarkdown(data, data.resolvedTab), data, 'both'),
      ),
  );

  server.registerTool(
    'judex_get_review_notes',
    {
      description:
        'List pinned Review Notes left on the target tab route filtered by status (open, resolved, or all).',
      inputSchema: {
        tabId: tabIdSchema,
        status: z.enum(['open', 'resolved', 'all']).default('open'),
        format: outputFormatSchema,
      },
    },
    async ({ tabId, status, format }) =>
      await callBridge<ReviewNotesRpcResult & { resolvedTab: McpResolvedTab }>(
        transport,
        'get_review_notes',
        { ...tabParam(tabId), status },
        TOOL_TIMEOUT_MS.fast,
        (data) => buildTextResult(formatReviewNotesMarkdown(data, data.resolvedTab), data, format),
      ),
  );

  server.registerTool(
    'judex_resolve_review_notes',
    {
      description:
        'Mark one or more Review Notes on the target tab route as resolved or reopened with an optional resolution note.',
      inputSchema: {
        tabId: tabIdSchema,
        noteIds: z.array(z.string().min(1)).min(1),
        resolutionNote: z.string().optional(),
        status: z.enum(['resolved', 'open']).default('resolved'),
      },
    },
    async ({ tabId, noteIds, resolutionNote, status }) =>
      await callBridge<ReviewNotesRpcResult & { resolvedTab: McpResolvedTab }>(
        transport,
        'resolve_review_notes',
        {
          ...tabParam(tabId),
          noteIds,
          ...(resolutionNote === undefined ? {} : { resolutionNote }),
          status,
        },
        TOOL_TIMEOUT_MS.fast,
        (data) => buildTextResult(formatReviewNotesMarkdown(data, data.resolvedTab), data, 'both'),
      ),
  );
}
