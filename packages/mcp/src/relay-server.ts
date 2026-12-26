import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js';
import packageJson from '../package.json' with { type: 'json' };
import type { BridgeTransport } from './election.ts';
import type { RelayErrorCode } from './wire.ts';

const DEFAULT_TOOL_TIMEOUT_MS = 30_000;

const INQUEST_APP_ICON_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">',
  '<rect x="4" y="4" width="120" height="120" rx="28" fill="#2E313D"/>',
  '<rect x="6" y="6" width="116" height="116" rx="26" fill="#141517"/>',
  '<g transform="translate(16, 16) scale(0.96)">',
  '<path d="M 50 10 A 40 40 0 1 1 10 50 H 30 A 20 20 0 0 0 50 70 Z" fill="#F3F2EE"/>',
  '<path d="M 10.62 43 A 40 40 0 0 1 43 10.62 V 43 Z" fill="#EA5444"/>',
  '</g>',
  '</svg>',
].join('');

const INQUEST_APP_ICON_DATA_URI = `data:image/svg+xml;base64,${Buffer.from(INQUEST_APP_ICON_SVG, 'utf8').toString('base64')}`;

const SERVER_INSTRUCTIONS =
  'Inquest inspects live Chrome tabs (not headless). Start with inquest_list_tabs or inquest_run before edits. Re-verify UI edits with inquest_run({ showOverlay: false }). Omit selector in inquest_probe_element for pinned Probe elements. inquest_capture_viewport never steals focus (on TAB_NOT_ACTIVE, ask the user to activate the tab). Clear temporary overlays with inquest_clear_overlay. Never read, print, or commit ~/.inquest/mcp-bridge.json tokens.';

const RELAY_ERROR_HINTS: Record<RelayErrorCode, string> = {
  EXTENSION_NOT_CONNECTED:
    'Ensure Chrome is running with the Inquest extension loaded, then turn on MCP Bridge in Inquest (Popup, Side Panel, or Options #mcp) to auto-pair.',
  AUTH_FAILED:
    'Bridge pairing is out of sync. Open Inquest Options #mcp and click Re-pair (or run `npx -y @judexlabs/inquest-mcp --reset-pairing`).',
  PAIRING_LOCKED:
    'Bridge is already paired with another extension. Unpair the original browser or run `npx -y @judexlabs/inquest-mcp --reset-pairing`, then retry pairing.',
  PROTOCOL_MISMATCH:
    'Protocol version mismatch. Update the Inquest Chrome extension to 0.5.0+ and @judexlabs/inquest-mcp to 0.4.0+, then reload both.',
  TIMEOUT:
    'The extension did not respond before the timeout expired. Confirm Chrome is responsive and the tab is not paused in DevTools.',
  EXECUTION_FAILED: 'Verify the tool arguments and current page state, then retry.',
};

type RelayBridgeTransport = Pick<BridgeTransport, 'listTools' | 'callTool' | 'onToolsListChanged'>;

export function resolveToolTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.INQUEST_MCP_TOOL_TIMEOUT_MS?.trim();

  if (raw === undefined || raw.length === 0) {
    return DEFAULT_TOOL_TIMEOUT_MS;
  }

  const parsed = Number(raw);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_TOOL_TIMEOUT_MS;
  }

  return parsed;
}

export function formatRelayError(error: { code: RelayErrorCode; message: string }): CallToolResult {
  const text = `[${error.code}] ${error.message}\nGuidance: ${RELAY_ERROR_HINTS[error.code]}`;

  return {
    content: [{ type: 'text', text }],
    isError: true,
  };
}

export function createRelayMcpServer(
  transport: RelayBridgeTransport,
  options?: { toolTimeoutMs?: number },
): Server {
  const explicitTimeout = options?.toolTimeoutMs;
  const toolTimeoutMs =
    explicitTimeout !== undefined && Number.isFinite(explicitTimeout) && explicitTimeout > 0
      ? explicitTimeout
      : resolveToolTimeoutMs();

  const server = new Server(
    {
      name: 'inquest',
      title: 'Inquest',
      version: packageJson.version,
      websiteUrl: 'https://github.com/judexlabs/inquest',
      icons: [
        {
          src: INQUEST_APP_ICON_DATA_URI,
          mimeType: 'image/svg+xml',
          sizes: ['any'],
        },
      ],
    },
    {
      capabilities: {
        tools: {
          listChanged: true,
        },
      },
      instructions: SERVER_INSTRUCTIONS,
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const tools = await transport.listTools();

    return { tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
      const outcome = await transport.callTool(
        request.params.name,
        request.params.arguments,
        toolTimeoutMs,
      );

      if (!outcome.ok) {
        return formatRelayError(outcome.error);
      }

      return outcome.result as CallToolResult;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unexpected bridge error.';

      return formatRelayError({ code: 'EXECUTION_FAILED', message });
    }
  });

  let closed = false;

  const unsubscribeToolsChanged = transport.onToolsListChanged(() => {
    if (closed || server.transport === undefined) {
      return;
    }

    void server.sendToolListChanged().catch(() => {
      process.stderr.write(
        '[inquest-mcp] Warning: Failed to send tools/list_changed notification.\n',
      );
    });
  });

  const previousOnClose = server.onclose;

  server.onclose = () => {
    closed = true;

    unsubscribeToolsChanged();

    previousOnClose?.();
  };

  const originalClose = server.close.bind(server);

  server.close = async () => {
    closed = true;

    unsubscribeToolsChanged();

    await originalClose();
  };

  return server;
}
