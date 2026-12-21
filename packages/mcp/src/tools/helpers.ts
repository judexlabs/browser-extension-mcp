import type { McpRpcMethod } from '@judexlabs/browser-extension-protocol';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { BridgeTransport } from '../election.ts';
import { formatRpcError } from '../formatters.ts';

export type OutputFormat = 'json' | 'markdown' | 'both';

export type RpcInvoker = Pick<BridgeTransport, 'invoke'>;

export const TOOL_TIMEOUT_MS = {
  fast: 15_000,
  heavy: 30_000,
} as const;

function errorResult(message: string) {
  return {
    content: [{ type: 'text', text: message }],
    isError: true,
  } satisfies CallToolResult;
}

export function buildTextResult(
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

export async function callBridge<T>(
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

export function tabParam(tabId: number | undefined) {
  return (tabId === undefined ? {} : { tabId }) satisfies Record<string, unknown>;
}
