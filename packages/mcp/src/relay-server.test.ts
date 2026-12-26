import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  ToolListChangedNotificationSchema,
  type CallToolResult,
} from '@modelcontextprotocol/sdk/types.js';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import type { BridgeTransport } from './election.ts';
import type { RelayResult } from './hub.ts';
import { createRelayMcpServer, formatRelayError, resolveToolTimeoutMs } from './relay-server.ts';
import type { McpToolDescriptor, RelayErrorCode } from './wire.ts';

type RelayTransport = Pick<BridgeTransport, 'listTools' | 'callTool' | 'onToolsListChanged'>;

interface FakeCallRecord {
  name: string;
  args: unknown;
  timeoutMs: number | undefined;
}

interface FakeTransportHarness {
  transport: RelayTransport;
  calls: FakeCallRecord[];
  setTools: (tools: McpToolDescriptor[]) => void;
  setCallHandler: (
    handler: (name: string, args: unknown, timeoutMs?: number) => Promise<RelayResult>,
  ) => void;
  emitToolsListChanged: () => void;
  getListenerCount: () => number;
}

function createFakeTransport(initialTools: McpToolDescriptor[] = []): FakeTransportHarness {
  let tools = initialTools;
  const listeners = new Set<() => void>();
  const calls: FakeCallRecord[] = [];
  let callHandler: (
    name: string,
    args: unknown,
    timeoutMs?: number,
  ) => Promise<RelayResult> = async () => ({
    ok: true,
    result: { content: [{ type: 'text', text: 'ok' }] },
  });

  const transport: RelayTransport = {
    listTools: async () => tools,
    callTool: async (name, args, timeoutMs) => {
      calls.push({ name, args, timeoutMs });

      return await callHandler(name, args, timeoutMs);
    },
    onToolsListChanged: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };

  return {
    transport,
    calls,
    setTools: (nextTools) => {
      tools = nextTools;
    },
    setCallHandler: (handler) => {
      callHandler = handler;
    },
    emitToolsListChanged: () => {
      for (const listener of listeners) {
        listener();
      }
    },
    getListenerCount: () => listeners.size,
  };
}

interface ConnectedSession {
  client: Client;
  server: ReturnType<typeof createRelayMcpServer>;
  close: () => Promise<void>;
}

const activeSessions: ConnectedSession[] = [];

async function connectClientToRelay(
  transport: RelayTransport,
  options?: { toolTimeoutMs?: number },
) {
  const server = createRelayMcpServer(transport, options);
  const client = new Client({ name: 'relay-test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  const session: ConnectedSession = {
    client,
    server,
    close: async () => {
      await Promise.allSettled([client.close(), server.close()]);
    },
  };

  activeSessions.push(session);

  return session;
}

afterEach(async () => {
  while (activeSessions.length > 0) {
    const session = activeSessions.pop();

    if (session !== undefined) {
      await session.close();
    }
  }
});

describe('resolveToolTimeoutMs', () => {
  it('defaults to 30000ms and parses positive finite INQUEST_MCP_TOOL_TIMEOUT_MS values', () => {
    expect(resolveToolTimeoutMs({})).toBe(30_000);
    expect(resolveToolTimeoutMs({ INQUEST_MCP_TOOL_TIMEOUT_MS: '12500' })).toBe(12_500);
    expect(resolveToolTimeoutMs({ INQUEST_MCP_TOOL_TIMEOUT_MS: '  45000  ' })).toBe(45_000);
    expect(resolveToolTimeoutMs({ INQUEST_MCP_TOOL_TIMEOUT_MS: '1e4' })).toBe(10_000);
  });

  it('ignores empty, non-positive, non-finite, and malformed timeout values', () => {
    const invalidValues = ['', '   ', '0', '-1', '-5000', 'NaN', 'Infinity', '-Infinity', '100ms'];

    for (const rawValue of invalidValues) {
      expect(resolveToolTimeoutMs({ INQUEST_MCP_TOOL_TIMEOUT_MS: rawValue }), rawValue).toBe(
        30_000,
      );
    }
  });
});

describe('formatRelayError', () => {
  it('formats all 6 transport error codes with actionable guidance and 0.5.0+ mismatch hint', () => {
    const allCodes: RelayErrorCode[] = [
      'EXTENSION_NOT_CONNECTED',
      'AUTH_FAILED',
      'PAIRING_LOCKED',
      'PROTOCOL_MISMATCH',
      'TIMEOUT',
      'EXECUTION_FAILED',
    ];

    for (const code of allCodes) {
      const result = formatRelayError({ code, message: `boom-${code}` });

      expect(result.isError).toBe(true);
      expect(result.content).toHaveLength(1);
      expect(result.content[0]?.type).toBe('text');

      const text = result.content[0]?.type === 'text' ? result.content[0].text : '';

      expect(text).toContain(`[${code}] boom-${code}`);
      expect(text).toContain('Guidance:');
    }

    const mismatch = formatRelayError({ code: 'PROTOCOL_MISMATCH', message: 'version drift' });
    const mismatchText = mismatch.content[0]?.type === 'text' ? mismatch.content[0].text : '';

    expect(mismatchText).toContain('0.5.0+');
  });
});

describe('createRelayMcpServer', () => {
  it('returns transport.listTools() verbatim including arbitrary future tools', async () => {
    const futureTools: McpToolDescriptor[] = [
      {
        name: 'inquest_future_tool',
        description: 'Hypothetical future extension tool.',
        inputSchema: {
          type: 'object',
          properties: {
            target: { type: 'string' },
            depth: { type: 'integer', minimum: 1 },
          },
          required: ['target'],
          additionalProperties: false,
        },
      },
      {
        name: 'inquest_minimal_tool',
        inputSchema: { type: 'object', properties: {} },
      },
    ];

    const harness = createFakeTransport(futureTools);
    const { client } = await connectClientToRelay(harness.transport);

    expect(client.getServerCapabilities()?.tools?.listChanged).toBe(true);

    const response = await client.listTools();

    expect(response.tools).toEqual(futureTools);
  });

  it('forwards tools/call name, arguments, and timeoutMs verbatim and returns text, image, structuredContent, and isError results untouched', async () => {
    const harness = createFakeTransport([
      {
        name: 'inquest_future_tool',
        inputSchema: { type: 'object', properties: {} },
      },
    ]);

    const { client } = await connectClientToRelay(harness.transport, { toolTimeoutMs: 42_000 });

    const richResult: CallToolResult = {
      content: [
        { type: 'text', text: 'Captured snapshot' },
        { type: 'image', mimeType: 'image/jpeg', data: 'aW1hZ2U=' },
      ],
      structuredContent: {
        verdict: 'ok',
        nested: { count: 3, flags: ['a', 'b'] },
      },
    };

    harness.setCallHandler(async () => ({ ok: true, result: richResult }));

    const richArgs = { selector: '#hero', options: { depth: 2 } };
    const richResponse = await client.callTool({
      name: 'inquest_future_tool',
      arguments: richArgs,
    });

    expect(richResponse).toEqual(richResult);
    expect(harness.calls[0]).toEqual({
      name: 'inquest_future_tool',
      args: richArgs,
      timeoutMs: 42_000,
    });

    const businessErrorResult: CallToolResult = {
      content: [
        {
          type: 'text',
          text: '[PRO_REQUIRED] Upgrade required.\nFeature: seo-geo',
        },
      ],
      structuredContent: { code: 'PRO_REQUIRED', upgradeUrl: 'https://judexlabs.com/pricing' },
      isError: true,
    };

    harness.setCallHandler(async () => ({ ok: true, result: businessErrorResult }));

    const businessErrorResponse = await client.callTool({
      name: 'inquest_future_tool',
    });

    expect(businessErrorResponse).toEqual(businessErrorResult);
    expect(harness.calls[1]).toEqual({
      name: 'inquest_future_tool',
      args: undefined,
      timeoutMs: 42_000,
    });
  });

  it('uses INQUEST_MCP_TOOL_TIMEOUT_MS from environment when toolTimeoutMs option is omitted', async () => {
    const previous = process.env.INQUEST_MCP_TOOL_TIMEOUT_MS;
    process.env.INQUEST_MCP_TOOL_TIMEOUT_MS = '17500';

    try {
      const harness = createFakeTransport();
      const { client } = await connectClientToRelay(harness.transport);

      await client.callTool({ name: 'inquest_any', arguments: { ok: true } });

      expect(harness.calls[0]?.timeoutMs).toBe(17_500);
    } finally {
      if (previous === undefined) {
        delete process.env.INQUEST_MCP_TOOL_TIMEOUT_MS;
      } else {
        process.env.INQUEST_MCP_TOOL_TIMEOUT_MS = previous;
      }
    }
  });

  it('maps all 6 transport errors and rejected callTool calls to CallToolResult isError with guidance', async () => {
    const harness = createFakeTransport();
    const { client } = await connectClientToRelay(harness.transport);

    const errorCases: Array<{ code: RelayErrorCode; expectedSnippet: string }> = [
      { code: 'EXTENSION_NOT_CONNECTED', expectedSnippet: 'MCP Bridge' },
      { code: 'AUTH_FAILED', expectedSnippet: 'Re-pair' },
      { code: 'PAIRING_LOCKED', expectedSnippet: '--reset-pairing' },
      { code: 'PROTOCOL_MISMATCH', expectedSnippet: '0.5.0+' },
      { code: 'TIMEOUT', expectedSnippet: 'timeout' },
      { code: 'EXECUTION_FAILED', expectedSnippet: 'retry' },
    ];

    for (const errorCase of errorCases) {
      harness.setCallHandler(async () => ({
        ok: false,
        error: { code: errorCase.code, message: `failure:${errorCase.code}` },
      }));

      const result = (await client.callTool({
        name: 'inquest_any',
        arguments: {},
      })) as CallToolResult;

      expect(result.isError).toBe(true);
      const text = result.content[0]?.type === 'text' ? result.content[0].text : '';

      expect(text).toContain(`[${errorCase.code}] failure:${errorCase.code}`);
      expect(text.toLowerCase()).toContain(errorCase.expectedSnippet.toLowerCase());
    }

    harness.setCallHandler(async () => {
      throw new Error('socket exploded');
    });

    const thrownResult = (await client.callTool({
      name: 'inquest_any',
      arguments: {},
    })) as CallToolResult;

    expect(thrownResult.isError).toBe(true);
    const thrownText = thrownResult.content[0]?.type === 'text' ? thrownResult.content[0].text : '';

    expect(thrownText).toContain('[EXECUTION_FAILED] socket exploded');
    expect(thrownText).toContain('Guidance:');
  });

  it('sends notifications/tools/list_changed when onToolsListChanged fires and unsubscribes on close', async () => {
    const harness = createFakeTransport([
      { name: 'inquest_initial', inputSchema: { type: 'object', properties: {} } },
    ]);

    const { client, server } = await connectClientToRelay(harness.transport);

    expect(harness.getListenerCount()).toBe(1);

    let notificationCount = 0;

    const notificationReceived = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timed out waiting for notifications/tools/list_changed.'));
      }, 2_000);

      client.setNotificationHandler(ToolListChangedNotificationSchema, () => {
        notificationCount += 1;

        clearTimeout(timer);

        resolve();
      });
    });

    harness.setTools([
      { name: 'inquest_initial', inputSchema: { type: 'object', properties: {} } },
      { name: 'inquest_dynamic_added', inputSchema: { type: 'object', properties: {} } },
    ]);

    harness.emitToolsListChanged();

    await notificationReceived;

    expect(notificationCount).toBe(1);

    const updated = await client.listTools();

    expect(updated.tools.map((tool) => tool.name)).toEqual([
      'inquest_initial',
      'inquest_dynamic_added',
    ]);

    await server.close();

    expect(harness.getListenerCount()).toBe(0);

    harness.emitToolsListChanged();

    expect(notificationCount).toBe(1);
  });

  it('ignores onToolsListChanged before connect and unsubscribes when closed before connect', async () => {
    const harness = createFakeTransport();
    const server = createRelayMcpServer(harness.transport);

    expect(harness.getListenerCount()).toBe(1);

    expect(() => harness.emitToolsListChanged()).not.toThrow();

    await server.close();

    expect(harness.getListenerCount()).toBe(0);
  });
});
