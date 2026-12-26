import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import WebSocket from 'ws';
import {
  isAllowedClientOrigin,
  isAllowedExtensionOrigin,
  parseBridgeWireFrame,
  verifyTokenTimingSafe,
} from './auth.ts';
import { createFileBridgeConfigStore, createMemoryBridgeConfigStore } from './config.ts';
import { createBridgeHub, type BridgeHub } from './hub.ts';
import {
  computeToolsDigest,
  loadBootstrapTools,
  loadToolsCache,
  resolveToolsCachePath,
  saveToolsCacheAtomic,
} from './tools-cache.ts';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PAIRING_LOCKED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type BridgeWireFrame,
  type JsonRpcRequestFrame,
  type McpToolDescriptor,
} from './wire.ts';

const TEST_TOKEN = 'secret-test-token-12345';
const EXT_ORIGIN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';
const EXT_ORIGIN_B = 'chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba';

const SAMPLE_TOOLS: McpToolDescriptor[] = [
  {
    name: 'inquest_list_tabs',
    description: 'List open tabs.',
    inputSchema: { type: 'object', properties: {} },
  },
];

const UPDATED_TOOLS: McpToolDescriptor[] = [
  ...SAMPLE_TOOLS,
  {
    name: 'inquest_extra',
    description: 'Extra tool.',
    inputSchema: { type: 'object', properties: { flag: { type: 'boolean' } } },
  },
];

const activeHubs: BridgeHub[] = [];
const activeSockets: WebSocket[] = [];
const tempDirs: string[] = [];

function trackHub(hub: BridgeHub) {
  activeHubs.push(hub);

  return hub;
}

function trackSocket(ws: WebSocket) {
  activeSockets.push(ws);

  return ws;
}

async function createTempHome() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'inquest-mcp-hub-'));

  tempDirs.push(dir);

  return dir;
}

function waitForOpen(ws: WebSocket) {
  return new Promise<void>((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve();

      return;
    }

    const onOpen = () => {
      ws.off('error', onError);

      resolve();
    };

    const onError = (error: Error) => {
      ws.off('open', onOpen);

      reject(error);
    };

    ws.once('open', onOpen);

    ws.once('error', onError);
  });
}

function waitForClose(ws: WebSocket) {
  return new Promise<{ code: number; reason: string }>((resolve) => {
    if (ws.readyState === WebSocket.CLOSED) {
      resolve({ code: 1000, reason: '' });

      return;
    }

    ws.once('close', (code, reason) => {
      resolve({ code, reason: reason.toString('utf8') });
    });
  });
}

function rawToText(raw: WebSocket.RawData) {
  if (typeof raw === 'string') {
    return raw;
  }

  if (Buffer.isBuffer(raw)) {
    return raw.toString('utf8');
  }

  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString('utf8');
  }

  return Buffer.from(raw).toString('utf8');
}

function waitForFrame(ws: WebSocket) {
  return new Promise<BridgeWireFrame>((resolve, reject) => {
    const onMessage = (raw: WebSocket.RawData) => {
      ws.off('error', onError);

      resolve(JSON.parse(rawToText(raw)) as BridgeWireFrame);
    };

    const onError = (error: Error) => {
      ws.off('message', onMessage);

      reject(error);
    };

    ws.once('message', onMessage);

    ws.once('error', onError);
  });
}

function waitForMatchingFrame<T extends BridgeWireFrame>(
  ws: WebSocket,
  predicate: (frame: BridgeWireFrame) => frame is T,
  timeoutMs = 2_000,
) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMessage);

      reject(new Error('Timed out waiting for matching WebSocket frame.'));
    }, timeoutMs);

    const onMessage = (raw: WebSocket.RawData) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (predicate(frame)) {
        clearTimeout(timer);

        ws.off('message', onMessage);

        resolve(frame);
      }
    };

    ws.on('message', onMessage);
  });
}

function isToolsListRequest(frame: BridgeWireFrame): frame is JsonRpcRequestFrame {
  return 'jsonrpc' in frame && 'method' in frame && frame.method === 'tools/list' && 'id' in frame;
}

function isToolsCallRequest(frame: BridgeWireFrame): frame is JsonRpcRequestFrame {
  return 'jsonrpc' in frame && 'method' in frame && frame.method === 'tools/call' && 'id' in frame;
}

function isToolsListChangedNotification(frame: BridgeWireFrame) {
  return (
    'jsonrpc' in frame &&
    'method' in frame &&
    frame.method === 'notifications/tools/list_changed' &&
    !('id' in frame)
  );
}

function sendJson(ws: WebSocket, payload: unknown) {
  ws.send(JSON.stringify(payload));
}

function expectUpgradeHttpStatus(port: number, pathname: string, origin?: string) {
  return new Promise<number>((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: pathname,
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': Buffer.from('0123456789abcdef').toString('base64'),
        ...(origin === undefined ? {} : { Origin: origin }),
      },
    });

    req.on('response', (res) => {
      res.resume();

      resolve(res.statusCode ?? 0);
    });

    req.on('upgrade', (_res, socket) => {
      socket.destroy();

      resolve(101);
    });

    req.on('error', reject);

    req.end();
  });
}

async function connectAuthenticated(
  port: number,
  role: 'extension' | 'client',
  token: string,
  origin?: string,
  clientVersion?: string,
) {
  const pathname = role === 'extension' ? '/extension' : '/client';
  const headers = origin === undefined ? undefined : { Origin: origin };
  const ws = trackSocket(new WebSocket(`ws://127.0.0.1:${port}${pathname}`, { headers }));

  await waitForOpen(ws);

  const authFramePromise = waitForFrame(ws);

  sendJson(ws, {
    type: 'auth',
    protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
    token,
    role,
    ...(clientVersion === undefined ? {} : { clientVersion }),
  });

  const authReply = await authFramePromise;

  return { ws, authReply };
}

async function connectPaired(
  port: number,
  origin: string,
  protocolVersion: unknown = MCP_BRIDGE_PROTOCOL_VERSION,
  clientVersion?: string,
) {
  const ws = trackSocket(
    new WebSocket(`ws://127.0.0.1:${port}/extension`, { headers: { Origin: origin } }),
  );

  await waitForOpen(ws);

  const replyPromise = waitForFrame(ws);

  sendJson(ws, {
    type: 'pair',
    protocolVersion,
    ...(clientVersion === undefined ? {} : { clientVersion }),
  });

  const reply = await replyPromise;

  return { ws, reply };
}

function createTestStore(initial: { token?: string; pairedExtensionOrigin?: string | null } = {}) {
  return createMemoryBridgeConfigStore({
    port: 0,
    token: initial.token ?? TEST_TOKEN,
    pairedExtensionOrigin: initial.pairedExtensionOrigin ?? null,
  });
}

afterEach(async () => {
  for (const ws of activeSockets.splice(0)) {
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.terminate();
    }
  }

  for (const hub of activeHubs.splice(0)) {
    await hub.close();
  }

  for (const dir of tempDirs.splice(0)) {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('auth helpers', () => {
  it('allows only strict chrome-extension origins for /extension', () => {
    expect(isAllowedExtensionOrigin(EXT_ORIGIN)).toBe(true);

    expect(isAllowedExtensionOrigin('chrome-extension://')).toBe(false);

    expect(isAllowedExtensionOrigin('chrome-extension://abc/evil')).toBe(false);

    expect(isAllowedExtensionOrigin('https://localhost')).toBe(false);

    expect(isAllowedExtensionOrigin(undefined)).toBe(false);

    expect(isAllowedExtensionOrigin('https://evil.com')).toBe(false);

    expect(isAllowedExtensionOrigin('http://127.0.0.1:3000')).toBe(false);
  });

  it('parses v3 control frames and JSON-RPC 2.0 frames while rejecting legacy RPC frames', () => {
    expect(
      parseBridgeWireFrame(Buffer.from(JSON.stringify({ type: 'pair', protocolVersion: 2 }))),
    ).toEqual({
      type: 'pair',
      protocolVersion: 2,
    });

    expect(
      parseBridgeWireFrame(
        Buffer.from(
          JSON.stringify({
            type: 'auth',
            protocolVersion: 2,
            token: TEST_TOKEN,
            role: 'extension',
            capabilities: ['legacy'],
          }),
        ),
      ),
    ).toEqual({
      type: 'auth',
      protocolVersion: 2,
      token: TEST_TOKEN,
      role: 'extension',
    });

    expect(
      parseBridgeWireFrame(
        Buffer.from(
          JSON.stringify({
            type: 'pair_ok',
            protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
            token: TEST_TOKEN,
            hubId: 'hub-1',
            extensionConnected: true,
          }),
        ),
      ),
    ).toEqual({
      type: 'pair_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: TEST_TOKEN,
      hubId: 'hub-1',
      extensionConnected: true,
    });

    expect(
      parseBridgeWireFrame(
        Buffer.from(
          JSON.stringify({ type: 'pair_error', code: 'PAIRING_LOCKED', message: 'Locked' }),
        ),
      ),
    ).toEqual({ type: 'pair_error', code: 'PAIRING_LOCKED', message: 'Locked' });

    expect(parseBridgeWireFrame(Buffer.from(JSON.stringify({ type: 'unpair' })))).toEqual({
      type: 'unpair',
    });

    expect(parseBridgeWireFrame(Buffer.from(JSON.stringify({ type: 'unpair_ok' })))).toEqual({
      type: 'unpair_ok',
    });

    expect(
      parseBridgeWireFrame(
        Buffer.from(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: 'inquest_list_tabs', arguments: {} },
          }),
        ),
      ),
    ).toEqual({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'inquest_list_tabs', arguments: {} },
    });

    expect(
      parseBridgeWireFrame(
        Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: 'abc', method: 'tools/list' })),
      ),
    ).toEqual({ jsonrpc: '2.0', id: 'abc', method: 'tools/list' });

    expect(
      parseBridgeWireFrame(
        Buffer.from(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' })),
      ),
    ).toEqual({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' });

    expect(
      parseBridgeWireFrame(
        Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { tools: [] } })),
      ),
    ).toEqual({ jsonrpc: '2.0', id: 1, result: { tools: [] } });

    expect(
      parseBridgeWireFrame(
        Buffer.from(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            error: {
              code: -32001,
              message: 'Offline',
              data: { relayCode: 'EXTENSION_NOT_CONNECTED' },
            },
          }),
        ),
      ),
    ).toEqual({
      jsonrpc: '2.0',
      id: 1,
      error: { code: -32001, message: 'Offline', data: { relayCode: 'EXTENSION_NOT_CONNECTED' } },
    });

    expect(
      parseBridgeWireFrame(
        Buffer.from(
          JSON.stringify({ type: 'request', requestId: '1', method: 'list_tabs', timeoutMs: 1000 }),
        ),
      ),
    ).toBeNull();

    expect(
      parseBridgeWireFrame(
        Buffer.from(JSON.stringify({ type: 'response', requestId: '1', ok: true, data: {} })),
      ),
    ).toBeNull();

    expect(
      parseBridgeWireFrame(
        Buffer.from(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'resources/read' })),
      ),
    ).toBeNull();

    expect(
      parseBridgeWireFrame(
        Buffer.from(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            result: {},
            error: { code: -32000, message: 'Both' },
          }),
        ),
      ),
    ).toBeNull();
  });

  it('allows only absent Origin for /client', () => {
    expect(isAllowedClientOrigin(undefined)).toBe(true);

    expect(isAllowedClientOrigin('https://evil.com')).toBe(false);

    expect(isAllowedClientOrigin(EXT_ORIGIN)).toBe(false);
  });

  it('compares tokens in UTF-8 bytes timing-safely', () => {
    expect(verifyTokenTimingSafe(TEST_TOKEN, TEST_TOKEN)).toBe(true);

    expect(verifyTokenTimingSafe(TEST_TOKEN, 'short')).toBe(false);

    expect(verifyTokenTimingSafe('αβγ', 'αβγ')).toBe(true);

    expect(verifyTokenTimingSafe('abc', 'αβ')).toBe(false);

    expect(verifyTokenTimingSafe('', '')).toBe(false);
  });
});

describe('createBridgeHub', () => {
  it('binds to 127.0.0.1 ephemeral port and guards upgrade origins with 403', async () => {
    const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

    expect(hub.port).toBeGreaterThan(0);

    expect(hub.hubId.length).toBeGreaterThan(0);

    expect(hub.isExtensionConnected()).toBe(false);

    expect(await expectUpgradeHttpStatus(hub.port, '/extension')).toBe(403);

    expect(await expectUpgradeHttpStatus(hub.port, '/extension', 'chrome-extension://')).toBe(403);

    expect(
      await expectUpgradeHttpStatus(hub.port, '/extension', 'chrome-extension://abc/evil'),
    ).toBe(403);

    expect(await expectUpgradeHttpStatus(hub.port, '/extension', 'https://evil.com')).toBe(403);

    expect(await expectUpgradeHttpStatus(hub.port, '/client', 'https://evil.com')).toBe(403);
  });

  it('closes unauthenticated sockets after authTimeoutMs', async () => {
    const hub = trackHub(
      await createBridgeHub({ configStore: createTestStore(), authTimeoutMs: 40 }),
    );

    const ws = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(ws);

    const closed = await waitForClose(ws);

    expect(closed.code).toBe(MCP_WS_CLOSE_AUTH_FAILED);
  });

  it('rejects unauthenticated JSON-RPC tools/call on /extension and /client with AUTH_FAILED and 4001', async () => {
    const homeDir = await createTempHome();
    const configStore = createFileBridgeConfigStore({ homeDir });
    const hub = trackHub(await createBridgeHub({ configStore, port: 0 }));
    const token = configStore.load().token;

    const ext = await connectAuthenticated(hub.port, 'extension', token, EXT_ORIGIN);

    const seenByExtension: JsonRpcRequestFrame[] = [];

    ext.ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (isToolsCallRequest(frame)) {
        seenByExtension.push(frame);
      }
    });

    const unauthClient = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(unauthClient);

    const clientReplyPromise = waitForFrame(unauthClient);
    const clientClosePromise = waitForClose(unauthClient);

    sendJson(unauthClient, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'inquest_list_tabs' },
    });

    expect(await clientReplyPromise).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect((await clientClosePromise).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    const unauthExt = trackSocket(
      new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN_B } }),
    );

    await waitForOpen(unauthExt);

    const extReplyPromise = waitForFrame(unauthExt);
    const extClosePromise = waitForClose(unauthExt);

    sendJson(unauthExt, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'inquest_list_tabs' },
    });

    expect(await extReplyPromise).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect((await extClosePromise).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    expect(seenByExtension).toEqual([]);

    expect(loadToolsCache(homeDir)).toBeNull();
  });

  it('rejects wrong token with 4001 and protocolVersion 2 auth/pair with 4003 upgrade hint', async () => {
    const configStore = createTestStore();
    const hub = trackHub(await createBridgeHub({ configStore }));

    const badTokenWs = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(badTokenWs);

    const badTokenFramePromise = waitForFrame(badTokenWs);
    const badTokenClosePromise = waitForClose(badTokenWs);

    sendJson(badTokenWs, {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: 'wrong-token',
      role: 'client',
    });

    expect(await badTokenFramePromise).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect((await badTokenClosePromise).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    const badProtoAuthWs = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(badProtoAuthWs);

    const badProtoAuthFramePromise = waitForFrame(badProtoAuthWs);
    const badProtoAuthClosePromise = waitForClose(badProtoAuthWs);

    sendJson(badProtoAuthWs, {
      type: 'auth',
      protocolVersion: 2,
      token: TEST_TOKEN,
      role: 'client',
    });

    const badProtoAuthFrame = await badProtoAuthFramePromise;
    const badProtoAuthClose = await badProtoAuthClosePromise;

    expect(badProtoAuthFrame).toMatchObject({ type: 'auth_error', code: 'PROTOCOL_MISMATCH' });

    const badProtoAuthMessage =
      !('jsonrpc' in badProtoAuthFrame) && badProtoAuthFrame.type === 'auth_error'
        ? badProtoAuthFrame.message
        : '';

    expect(badProtoAuthMessage).toContain('0.5.0+');
    expect(badProtoAuthMessage).toContain('0.4.0+');
    expect(Buffer.byteLength(badProtoAuthMessage, 'utf8')).toBeLessThanOrEqual(123);

    expect(badProtoAuthClose.code).toBe(MCP_WS_CLOSE_PROTOCOL_MISMATCH);

    const badProtoPair = await connectPaired(hub.port, EXT_ORIGIN, 2);

    expect(badProtoPair.reply).toMatchObject({ type: 'pair_error', code: 'PROTOCOL_MISMATCH' });

    const badProtoPairMessage =
      !('jsonrpc' in badProtoPair.reply) && badProtoPair.reply.type === 'pair_error'
        ? badProtoPair.reply.message
        : '';

    expect(badProtoPairMessage).toContain('0.5.0+');
    expect(badProtoPairMessage).toContain('0.4.0+');
    expect(Buffer.byteLength(badProtoPairMessage, 'utf8')).toBeLessThanOrEqual(123);

    expect((await waitForClose(badProtoPair.ws)).code).toBe(MCP_WS_CLOSE_PROTOCOL_MISMATCH);

    expect(configStore.load().pairedExtensionOrigin).toBeNull();
  });

  it('remaps colliding client request ids (id: 1) across two clients and isolates disconnects', async () => {
    const configStore = createTestStore();
    const hub = trackHub(await createBridgeHub({ configStore }));

    const ext = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    expect(ext.authReply).toEqual({
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: hub.hubId,
      extensionConnected: true,
    });

    expect(configStore.load().pairedExtensionOrigin).toBe(EXT_ORIGIN);

    const clientA = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);
    const clientB = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    const seenCalls: JsonRpcRequestFrame[] = [];
    let allThreeSeenResolve: (() => void) | null = null;
    const allThreeSeen = new Promise<void>((resolve) => {
      allThreeSeenResolve = resolve;
    });

    ext.ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (isToolsCallRequest(frame)) {
        seenCalls.push(frame);

        if (seenCalls.length === 3) {
          allThreeSeenResolve?.();
        }
      }
    });

    const clientAReplyPromise = waitForFrame(clientA.ws);
    const clientBReplyPromise = waitForFrame(clientB.ws);
    const hubReplyPromise = hub.callTool('inquest_get_dossier', { source: 'hub' }, 5_000);

    sendJson(clientA.ws, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'inquest_list_tabs', arguments: { source: 'clientA' } },
    });

    sendJson(clientB.ws, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'inquest_get_page_state', arguments: { source: 'clientB' } },
    });

    await allThreeSeen;

    const wireIds = new Set(seenCalls.map((call) => call.id));

    expect(wireIds.size).toBe(3);

    for (const req of [...seenCalls].reverse()) {
      const reqArgs = (req.params?.arguments ?? {}) as { source: string };

      sendJson(ext.ws, {
        jsonrpc: '2.0',
        id: req.id,
        result: {
          content: [{ type: 'text', text: reqArgs.source }],
          name: req.params?.name,
        },
      });
    }

    const [clientAReply, clientBReply, hubReply] = await Promise.all([
      clientAReplyPromise,
      clientBReplyPromise,
      hubReplyPromise,
    ]);

    expect(clientAReply).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: {
        content: [{ type: 'text', text: 'clientA' }],
        name: 'inquest_list_tabs',
      },
    });

    expect(clientBReply).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: {
        content: [{ type: 'text', text: 'clientB' }],
        name: 'inquest_get_page_state',
      },
    });

    expect(hubReply).toEqual({
      ok: true,
      result: {
        content: [{ type: 'text', text: 'hub' }],
        name: 'inquest_get_dossier',
      },
    });

    seenCalls.length = 0;

    let twoMoreResolve: (() => void) | null = null;
    const twoMoreSeen = new Promise<void>((resolve) => {
      twoMoreResolve = resolve;
    });

    ext.ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (isToolsCallRequest(frame) && seenCalls.length === 2) {
        twoMoreResolve?.();
      }
    });

    const clientBSecondReplyPromise = waitForFrame(clientB.ws);

    sendJson(clientA.ws, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'inquest_list_tabs', arguments: { source: 'droppedA' } },
    });

    sendJson(clientB.ws, {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'inquest_list_tabs', arguments: { source: 'survivingB' } },
    });

    await twoMoreSeen;

    const clientAClosed = waitForClose(clientA.ws);

    clientA.ws.close();

    await clientAClosed;

    for (const req of seenCalls) {
      const reqArgs = (req.params?.arguments ?? {}) as { source: string };

      sendJson(ext.ws, {
        jsonrpc: '2.0',
        id: req.id,
        result: { source: reqArgs.source },
      });
    }

    expect(await clientBSecondReplyPromise).toEqual({
      jsonrpc: '2.0',
      id: 1,
      result: { source: 'survivingB' },
    });
  });

  it('replaces an older extension socket cleanly when a new extension authenticates', async () => {
    const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

    const oldExt = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    const oldClosed = waitForClose(oldExt.ws);

    const oldRequestSeen = waitForMatchingFrame(oldExt.ws, isToolsCallRequest);

    const staleCallPromise = hub.callTool('inquest_list_tabs', undefined, 5_000);

    await oldRequestSeen;

    const newExt = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    await oldClosed;

    expect(await staleCallPromise).toMatchObject({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED' },
    });

    expect(hub.isExtensionConnected()).toBe(true);

    const newRequestPromise = waitForMatchingFrame(newExt.ws, isToolsCallRequest);
    const freshCallPromise = hub.callTool('inquest_list_tabs', undefined, 5_000);

    const incoming = await newRequestPromise;

    sendJson(newExt.ws, {
      jsonrpc: '2.0',
      id: incoming.id,
      result: { from: 'new-extension' },
    });

    expect(await freshCallPromise).toEqual({ ok: true, result: { from: 'new-extension' } });
  });

  it('immediately fails in-flight RPCs with EXTENSION_NOT_CONNECTED when extension drops', async () => {
    const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

    const ext = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);
    const client = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    let callCount = 0;
    let bothSeenResolve: (() => void) | null = null;
    const bothSeen = new Promise<void>((resolve) => {
      bothSeenResolve = resolve;
    });

    ext.ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (isToolsCallRequest(frame)) {
        callCount += 1;

        if (callCount === 2) {
          bothSeenResolve?.();
        }
      }
    });

    const clientReplyPromise = waitForFrame(client.ws);
    const hubReplyPromise = hub.callTool('inquest_list_tabs', undefined, 5_000);

    sendJson(client.ws, {
      jsonrpc: '2.0',
      id: 'drop-1',
      method: 'tools/call',
      params: { name: 'inquest_get_page_state' },
    });

    await bothSeen;

    ext.ws.terminate();

    const [clientReply, hubReply] = await Promise.all([clientReplyPromise, hubReplyPromise]);

    expect(hubReply).toMatchObject({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED' },
    });

    expect(clientReply).toMatchObject({
      jsonrpc: '2.0',
      id: 'drop-1',
      error: {
        data: { relayCode: 'EXTENSION_NOT_CONNECTED' },
      },
    });

    expect(hub.isExtensionConnected()).toBe(false);
  });

  it('locks pairing on first pair, serves JSON-RPC calls on same socket, and rejects subsequent pairs', async () => {
    const configStore = createTestStore();
    const hub = trackHub(await createBridgeHub({ configStore }));

    const first = await connectPaired(hub.port, EXT_ORIGIN);

    expect(first.reply).toEqual({
      type: 'pair_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: TEST_TOKEN,
      hubId: hub.hubId,
      extensionConnected: true,
    });

    expect(configStore.load().pairedExtensionOrigin).toBe(EXT_ORIGIN);

    expect(hub.isExtensionConnected()).toBe(true);

    const diffOriginAttempt = await connectPaired(hub.port, EXT_ORIGIN_B);

    expect(diffOriginAttempt.reply).toMatchObject({
      type: 'pair_error',
      code: 'PAIRING_LOCKED',
    });

    const diffMessage =
      !('jsonrpc' in diffOriginAttempt.reply) && diffOriginAttempt.reply.type === 'pair_error'
        ? diffOriginAttempt.reply.message
        : '';

    expect(diffMessage).toContain('npx -y @judexlabs/inquest-mcp --reset-pairing');
    expect(Buffer.byteLength(diffMessage, 'utf8')).toBeLessThanOrEqual(123);
    expect((await waitForClose(diffOriginAttempt.ws)).code).toBe(MCP_WS_CLOSE_PAIRING_LOCKED);

    const sameOriginAttempt = await connectPaired(hub.port, EXT_ORIGIN);

    expect(sameOriginAttempt.reply).toMatchObject({
      type: 'pair_error',
      code: 'PAIRING_LOCKED',
    });

    expect((await waitForClose(sameOriginAttempt.ws)).code).toBe(MCP_WS_CLOSE_PAIRING_LOCKED);

    const wrongOriginAuth = await connectAuthenticated(
      hub.port,
      'extension',
      TEST_TOKEN,
      EXT_ORIGIN_B,
    );

    expect(wrongOriginAuth.authReply).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect((await waitForClose(wrongOriginAuth.ws)).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    const incomingPromise = waitForMatchingFrame(first.ws, isToolsCallRequest);
    const rpcPromise = hub.callTool('inquest_list_tabs', undefined, 5_000);
    const incoming = await incomingPromise;

    sendJson(first.ws, {
      jsonrpc: '2.0',
      id: incoming.id,
      result: { tabs: [] },
    });

    expect(await rpcPromise).toEqual({ ok: true, result: { tabs: [] } });
  });

  it('rotates token and unlocks pairing on authenticated unpair so another extension can pair', async () => {
    const configStore = createTestStore();
    const hub = trackHub(await createBridgeHub({ configStore }));

    const extA = await connectPaired(hub.port, EXT_ORIGIN);

    const replyPromise = waitForMatchingFrame(
      extA.ws,
      (frame): frame is Extract<BridgeWireFrame, { type: 'unpair_ok' }> =>
        !('jsonrpc' in frame) && frame.type === 'unpair_ok',
    );
    const closePromise = waitForClose(extA.ws);

    sendJson(extA.ws, { type: 'unpair' });

    expect(await replyPromise).toEqual({ type: 'unpair_ok' });

    expect((await closePromise).code).toBe(1000);

    const rotated = configStore.load();

    expect(rotated.pairedExtensionOrigin).toBeNull();
    expect(rotated.token).not.toBe(TEST_TOKEN);

    const extB = await connectPaired(hub.port, EXT_ORIGIN_B);

    expect(extB.reply).toEqual({
      type: 'pair_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: rotated.token,
      hubId: hub.hubId,
      extensionConnected: true,
    });

    expect(configStore.load().pairedExtensionOrigin).toBe(EXT_ORIGIN_B);
  });

  it('actively revokes a connected extension on callTool after external unpairAndRotate', async () => {
    const configStore = createTestStore();
    const hub = trackHub(await createBridgeHub({ configStore }));

    const ext = await connectPaired(hub.port, EXT_ORIGIN);

    const revokedFramePromise = waitForMatchingFrame(
      ext.ws,
      (frame): frame is Extract<BridgeWireFrame, { type: 'auth_error' }> =>
        !('jsonrpc' in frame) && frame.type === 'auth_error',
    );
    const revokedClosePromise = waitForClose(ext.ws);

    configStore.unpairAndRotate();

    const rpcResult = await hub.callTool('inquest_list_tabs', undefined, 5_000);

    expect(rpcResult).toMatchObject({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED' },
    });

    expect(await revokedFramePromise).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect((await revokedClosePromise).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    expect(hub.isExtensionConnected()).toBe(false);
  });

  it('actively revokes a connected extension on heartbeat when backing config file is deleted', async () => {
    const homeDir = await createTempHome();
    const configStore = createFileBridgeConfigStore({ homeDir });
    const hub = trackHub(await createBridgeHub({ configStore, port: 0, heartbeatMs: 40 }));

    const ext = await connectPaired(hub.port, EXT_ORIGIN);

    const revokedFramePromise = waitForMatchingFrame(
      ext.ws,
      (frame): frame is Extract<BridgeWireFrame, { type: 'auth_error' }> =>
        !('jsonrpc' in frame) && frame.type === 'auth_error',
    );
    const revokedClosePromise = waitForClose(ext.ws);

    await fs.rm(configStore.configPath, { force: true });

    expect(await revokedFramePromise).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect((await revokedClosePromise).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    expect(hub.isExtensionConnected()).toBe(false);
  });

  it('rejects unauthenticated unpair and client pair/unpair without mutating configStore', async () => {
    const configStore = createTestStore();
    const hub = trackHub(await createBridgeHub({ configStore }));

    const pairedExt = await connectPaired(hub.port, EXT_ORIGIN);

    async function expectRejected(ws: WebSocket, payload: unknown) {
      const replyPromise = waitForFrame(ws);
      const closePromise = waitForClose(ws);

      sendJson(ws, payload);

      expect(await replyPromise).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

      expect((await closePromise).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);
    }

    const unauthExt = trackSocket(
      new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN_B } }),
    );

    await waitForOpen(unauthExt);

    await expectRejected(unauthExt, { type: 'unpair' });

    const unauthClientPair = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(unauthClientPair);

    await expectRejected(unauthClientPair, {
      type: 'pair',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
    });

    const unauthClientUnpair = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(unauthClientUnpair);

    await expectRejected(unauthClientUnpair, { type: 'unpair' });

    const authClientPair = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    await expectRejected(authClientPair.ws, {
      type: 'pair',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
    });

    const authClientUnpair = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    await expectRejected(authClientUnpair.ws, { type: 'unpair' });

    const incomingPromise = waitForMatchingFrame(pairedExt.ws, isToolsCallRequest);
    const rpcPromise = hub.callTool('inquest_list_tabs', undefined, 5_000);
    const incoming = await incomingPromise;

    sendJson(pairedExt.ws, {
      jsonrpc: '2.0',
      id: incoming.id,
      result: { intact: true },
    });

    expect(await rpcPromise).toEqual({ ok: true, result: { intact: true } });

    expect(configStore.load()).toMatchObject({
      token: TEST_TOKEN,
      pairedExtensionOrigin: EXT_ORIGIN,
    });
  });

  it('survives synchronous configStore I/O errors during pair, auth, unpair, callTool, and heartbeat', async () => {
    const baseStore = createTestStore();
    let failLoad = false;
    let failLock = false;
    let failUnpair = false;
    let onNextLoadFailure: (() => void) | null = null;

    const makeEacces = () => {
      const error = new Error(
        `EACCES: secret-path-/tmp/fake-leak-${TEST_TOKEN}`,
      ) as NodeJS.ErrnoException;

      error.code = 'EACCES';

      return error;
    };

    const flakyStore = {
      configPath: baseStore.configPath,
      port: baseStore.port,
      load: () => {
        if (failLoad) {
          const notify = onNextLoadFailure;

          onNextLoadFailure = null;

          notify?.();

          throw makeEacces();
        }

        return baseStore.load();
      },
      lockPairing: (origin: string) => {
        if (failLock) {
          throw makeEacces();
        }

        return baseStore.lockPairing(origin);
      },
      unpairAndRotate: () => {
        if (failUnpair) {
          throw makeEacces();
        }

        return baseStore.unpairAndRotate();
      },
    };

    let capturedStderr = '';
    const originalWrite = process.stderr.write.bind(process.stderr);

    process.stderr.write = ((chunk: string | Uint8Array) => {
      capturedStderr += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');

      return true;
    }) as typeof process.stderr.write;

    try {
      const hub = trackHub(await createBridgeHub({ configStore: flakyStore, heartbeatMs: 30 }));

      failLoad = true;

      const pairLoadWs = trackSocket(
        new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
      );

      await waitForOpen(pairLoadWs);

      const pairLoadClosed = waitForClose(pairLoadWs);

      sendJson(pairLoadWs, { type: 'pair', protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION });

      expect((await pairLoadClosed).code).toBe(1011);

      const authLoadWs = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

      await waitForOpen(authLoadWs);

      const authLoadClosed = waitForClose(authLoadWs);

      sendJson(authLoadWs, {
        type: 'auth',
        protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
        token: TEST_TOKEN,
        role: 'client',
      });

      expect((await authLoadClosed).code).toBe(1011);

      failLoad = false;
      failLock = true;

      const pairLockWs = trackSocket(
        new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
      );

      await waitForOpen(pairLockWs);

      const pairLockClosed = waitForClose(pairLockWs);

      sendJson(pairLockWs, { type: 'pair', protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION });

      expect((await pairLockClosed).code).toBe(1011);

      failLock = false;

      const ext = await connectPaired(hub.port, EXT_ORIGIN);

      expect(ext.reply).toMatchObject({ type: 'pair_ok', token: TEST_TOKEN });

      failLoad = true;

      const rpcError = await hub.callTool('inquest_list_tabs', undefined, 5_000);

      expect(rpcError).toEqual({
        ok: false,
        error: {
          code: 'EXECUTION_FAILED',
          message: 'Bridge configuration is temporarily unavailable.',
        },
      });

      expect(hub.isExtensionConnected()).toBe(true);

      await new Promise<void>((resolve) => {
        onNextLoadFailure = resolve;
      });

      expect(hub.isExtensionConnected()).toBe(true);

      failLoad = false;

      await waitForMatchingFrame(
        ext.ws,
        (frame): frame is Extract<BridgeWireFrame, { type: 'ping' }> =>
          !('jsonrpc' in frame) && frame.type === 'ping',
        500,
      );

      failUnpair = true;

      const unpairClosed = waitForClose(ext.ws);

      sendJson(ext.ws, { type: 'unpair' });

      expect((await unpairClosed).code).toBe(1011);

      failUnpair = false;

      expect(baseStore.load().pairedExtensionOrigin).toBe(EXT_ORIGIN);

      const reconnected = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

      expect(reconnected.authReply).toMatchObject({ type: 'auth_ok', extensionConnected: true });

      expect(capturedStderr).toContain('EACCES');
      expect(capturedStderr).not.toContain('secret-path-');
      expect(capturedStderr).not.toContain('fake-leak');
      expect(capturedStderr).not.toContain(TEST_TOKEN);
    } finally {
      process.stderr.write = originalWrite;
    }
  });

  it('syncs tools/list on extension connect and list_changed, persisting and broadcasting only on digest change', async () => {
    const homeDir = await createTempHome();
    const configStore = createFileBridgeConfigStore({ homeDir });
    const hub = trackHub(await createBridgeHub({ configStore, port: 0 }));
    const token = configStore.load().token;

    const client = await connectAuthenticated(hub.port, 'client', token);
    let localChanges = 0;

    const unsubscribe = hub.onToolsListChanged(() => {
      localChanges += 1;
    });

    const clientNotifs: BridgeWireFrame[] = [];

    client.ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (isToolsListChangedNotification(frame)) {
        clientNotifs.push(frame);
      }
    });

    let activeTools: McpToolDescriptor[] = SAMPLE_TOOLS;

    const ext1Ws = trackSocket(
      new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
    );

    await waitForOpen(ext1Ws);

    ext1Ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (isToolsListRequest(frame)) {
        sendJson(ext1Ws, { jsonrpc: '2.0', id: frame.id, result: { tools: activeTools } });
      }
    });

    const ext1PairReply = waitForMatchingFrame(
      ext1Ws,
      (frame): frame is Extract<BridgeWireFrame, { type: 'pair_ok' }> =>
        !('jsonrpc' in frame) && frame.type === 'pair_ok',
    );

    sendJson(ext1Ws, {
      type: 'pair',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      clientVersion: '0.5.0',
    });

    await ext1PairReply;

    await expect.poll(() => localChanges, { timeout: 2_000, interval: 10 }).toBe(1);
    await expect.poll(() => clientNotifs.length, { timeout: 2_000, interval: 10 }).toBe(1);

    expect(clientNotifs[0]).toEqual({
      jsonrpc: '2.0',
      method: 'notifications/tools/list_changed',
    });

    const cachePath = resolveToolsCachePath(homeDir);
    const savedFirst = loadToolsCache(homeDir);

    expect(savedFirst).toEqual({
      digest: computeToolsDigest(SAMPLE_TOOLS),
      extensionVersion: '0.5.0',
      tools: SAMPLE_TOOLS,
    });

    const firstStat = await fs.stat(cachePath);

    const noopSyncSeen = waitForMatchingFrame(ext1Ws, isToolsListRequest);

    sendJson(ext1Ws, { jsonrpc: '2.0', method: 'notifications/tools/list_changed' });

    await noopSyncSeen;

    const noopPong = waitForMatchingFrame(
      ext1Ws,
      (frame): frame is Extract<BridgeWireFrame, { type: 'pong' }> =>
        !('jsonrpc' in frame) && frame.type === 'pong' && frame.ts === 1,
    );

    sendJson(ext1Ws, { type: 'ping', ts: 1 });

    await noopPong;

    expect(localChanges).toBe(1);
    expect(clientNotifs.length).toBe(1);
    const afterNoopStat = await fs.stat(cachePath);

    expect(afterNoopStat.ino).toBe(firstStat.ino);
    expect(afterNoopStat.mtimeMs).toBe(firstStat.mtimeMs);

    activeTools = UPDATED_TOOLS;

    sendJson(ext1Ws, { jsonrpc: '2.0', method: 'notifications/tools/list_changed' });

    await expect.poll(() => localChanges, { timeout: 2_000, interval: 10 }).toBe(2);
    await expect.poll(() => clientNotifs.length, { timeout: 2_000, interval: 10 }).toBe(2);

    expect(loadToolsCache(homeDir)?.digest).toBe(computeToolsDigest(UPDATED_TOOLS));

    unsubscribe();

    const ext2Ws = trackSocket(
      new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
    );

    await waitForOpen(ext2Ws);

    const ext2SyncSawRequest = waitForMatchingFrame(ext2Ws, isToolsListRequest);

    sendJson(ext2Ws, {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token,
      role: 'extension',
      clientVersion: '0.5.0',
    });

    const ext2ToolsReq = await ext2SyncSawRequest;

    const statBeforeReconnect = await fs.stat(cachePath);

    sendJson(ext2Ws, {
      jsonrpc: '2.0',
      id: ext2ToolsReq.id,
      result: {
        tools: [...UPDATED_TOOLS].reverse().map((tool) => ({
          inputSchema: tool.inputSchema,
          name: tool.name,
          description: tool.description,
        })),
      },
    });

    const reconnectPong = waitForMatchingFrame(
      ext2Ws,
      (frame): frame is Extract<BridgeWireFrame, { type: 'pong' }> =>
        !('jsonrpc' in frame) && frame.type === 'pong' && frame.ts === 2,
    );

    sendJson(ext2Ws, { type: 'ping', ts: 2 });

    await reconnectPong;

    expect(clientNotifs.length).toBe(2);
    const afterReconnectStat = await fs.stat(cachePath);

    expect(afterReconnectStat.ino).toBe(statBeforeReconnect.ino);
    expect(afterReconnectStat.mtimeMs).toBe(statBeforeReconnect.mtimeMs);
  });

  it('serves cached tools when offline and falls back to bootstrap-tools.json when cache is missing', async () => {
    const emptyHome = await createTempHome();
    const emptyStore = createFileBridgeConfigStore({ homeDir: emptyHome });
    const emptyHub = trackHub(await createBridgeHub({ configStore: emptyStore, port: 0 }));

    expect(await emptyHub.listTools()).toEqual(loadBootstrapTools());

    const emptyClient = await connectAuthenticated(
      emptyHub.port,
      'client',
      emptyStore.load().token,
    );
    const emptyReplyPromise = waitForFrame(emptyClient.ws);

    sendJson(emptyClient.ws, { jsonrpc: '2.0', id: 'boot-1', method: 'tools/list' });

    expect(await emptyReplyPromise).toEqual({
      jsonrpc: '2.0',
      id: 'boot-1',
      result: { tools: loadBootstrapTools() },
    });

    const cachedHome = await createTempHome();
    const cachedStore = createFileBridgeConfigStore({ homeDir: cachedHome });

    saveToolsCacheAtomic({ tools: SAMPLE_TOOLS, extensionVersion: '0.5.0' }, cachedHome);

    const cachedHub = trackHub(await createBridgeHub({ configStore: cachedStore, port: 0 }));

    expect(await cachedHub.listTools()).toEqual(SAMPLE_TOOLS);

    const cachedClient = await connectAuthenticated(
      cachedHub.port,
      'client',
      cachedStore.load().token,
    );
    const cachedReplyPromise = waitForFrame(cachedClient.ws);

    sendJson(cachedClient.ws, { jsonrpc: '2.0', id: 'cache-1', method: 'tools/list' });

    expect(await cachedReplyPromise).toEqual({
      jsonrpc: '2.0',
      id: 'cache-1',
      result: { tools: SAMPLE_TOOLS },
    });
  });

  it('honors INQUEST_MCP_TOOL_TIMEOUT_MS for relayed /client tools/call frames', async () => {
    const previous = process.env.INQUEST_MCP_TOOL_TIMEOUT_MS;

    process.env.INQUEST_MCP_TOOL_TIMEOUT_MS = '60';

    try {
      const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

      await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

      const client = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);
      const replyPromise = waitForFrame(client.ws);

      sendJson(client.ws, {
        jsonrpc: '2.0',
        id: 'timeout-1',
        method: 'tools/call',
        params: { name: 'inquest_list_tabs' },
      });

      const reply = await replyPromise;

      expect(reply).toMatchObject({
        jsonrpc: '2.0',
        id: 'timeout-1',
        error: {
          code: -32005,
          data: { relayCode: 'TIMEOUT' },
        },
      });
    } finally {
      if (previous === undefined) {
        delete process.env.INQUEST_MCP_TOOL_TIMEOUT_MS;
      } else {
        process.env.INQUEST_MCP_TOOL_TIMEOUT_MS = previous;
      }
    }
  });
});
