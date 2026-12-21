import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PAIRING_LOCKED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type McpWireFrame,
} from '@judexlabs/inquest-protocol';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import WebSocket from 'ws';
import {
  isAllowedClientOrigin,
  isAllowedExtensionOrigin,
  parseMcpWireFrame,
  verifyTokenTimingSafe,
} from './auth.ts';
import { createFileBridgeConfigStore, createMemoryBridgeConfigStore } from './config.ts';
import { createBridgeHub, type BridgeHub } from './hub.ts';

const TEST_TOKEN = 'secret-test-token-12345';
const EXT_ORIGIN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';
const EXT_ORIGIN_B = 'chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba';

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
  return new Promise<McpWireFrame>((resolve, reject) => {
    const onMessage = (raw: WebSocket.RawData) => {
      ws.off('error', onError);

      resolve(JSON.parse(rawToText(raw)) as McpWireFrame);
    };

    const onError = (error: Error) => {
      ws.off('message', onMessage);

      reject(error);
    };

    ws.once('message', onMessage);

    ws.once('error', onError);
  });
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
  });

  const authReply = await authFramePromise;

  return { ws, authReply };
}

async function connectPaired(
  port: number,
  origin: string,
  protocolVersion: unknown = MCP_BRIDGE_PROTOCOL_VERSION,
) {
  const ws = trackSocket(
    new WebSocket(`ws://127.0.0.1:${port}/extension`, { headers: { Origin: origin } }),
  );

  await waitForOpen(ws);

  const replyPromise = waitForFrame(ws);

  sendJson(ws, { type: 'pair', protocolVersion });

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

  it('parses v2 pairing and unpair wire frames while preserving raw protocolVersion on pair', () => {
    expect(
      parseMcpWireFrame(Buffer.from(JSON.stringify({ type: 'pair', protocolVersion: 1 }))),
    ).toEqual({
      type: 'pair',
      protocolVersion: 1,
    });

    expect(
      parseMcpWireFrame(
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
      parseMcpWireFrame(
        Buffer.from(
          JSON.stringify({ type: 'pair_error', code: 'PAIRING_LOCKED', message: 'Locked' }),
        ),
      ),
    ).toEqual({ type: 'pair_error', code: 'PAIRING_LOCKED', message: 'Locked' });

    expect(parseMcpWireFrame(Buffer.from(JSON.stringify({ type: 'unpair' })))).toEqual({
      type: 'unpair',
    });

    expect(parseMcpWireFrame(Buffer.from(JSON.stringify({ type: 'unpair_ok' })))).toEqual({
      type: 'unpair_ok',
    });

    expect(
      parseMcpWireFrame(
        Buffer.from(
          JSON.stringify({
            type: 'auth',
            protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
            token: TEST_TOKEN,
            role: 'extension',
            capabilities: ['design-spec', 'review-notes'],
          }),
        ),
      ),
    ).toEqual({
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: TEST_TOKEN,
      role: 'extension',
      capabilities: ['design-spec', 'review-notes'],
    });

    expect(
      parseMcpWireFrame(
        Buffer.from(
          JSON.stringify({
            type: 'pair',
            protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
            capabilities: ['verdict-diff'],
          }),
        ),
      ),
    ).toEqual({
      type: 'pair',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      capabilities: ['verdict-diff'],
    });

    expect(
      parseMcpWireFrame(
        Buffer.from(
          JSON.stringify({
            type: 'auth',
            protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
            token: TEST_TOKEN,
            role: 'extension',
            capabilities: [123],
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

  it('rejects wrong token with 4001 and wrong protocolVersion with 4003', async () => {
    const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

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

    const badTokenFrame = await badTokenFramePromise;

    const badTokenClose = await badTokenClosePromise;

    expect(badTokenFrame).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect(badTokenClose.code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    const badProtoWs = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(badProtoWs);

    const badProtoFramePromise = waitForFrame(badProtoWs);
    const badProtoClosePromise = waitForClose(badProtoWs);

    sendJson(badProtoWs, {
      type: 'auth',
      protocolVersion: 99,
      token: TEST_TOKEN,
      role: 'client',
    });

    const badProtoFrame = await badProtoFramePromise;

    const badProtoClose = await badProtoClosePromise;

    expect(badProtoFrame).toMatchObject({ type: 'auth_error', code: 'PROTOCOL_MISMATCH' });

    expect(badProtoClose.code).toBe(MCP_WS_CLOSE_PROTOCOL_MISMATCH);
  });

  it('routes concurrent requests from two clients and hub through one extension socket', async () => {
    const configStore = createTestStore();

    const hub = trackHub(await createBridgeHub({ configStore }));

    const ext = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    expect(ext.authReply).toMatchObject({
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: hub.hubId,
      extensionConnected: true,
    });

    expect(configStore.load().pairedExtensionOrigin).toBe(EXT_ORIGIN);

    expect(hub.isExtensionConnected()).toBe(true);

    const clientA = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    const clientB = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    const seenRequests: Extract<McpWireFrame, { type: 'request' }>[] = [];
    let allReceivedResolve: (() => void) | null = null;

    const allReceived = new Promise<void>((resolve) => {
      allReceivedResolve = resolve;
    });

    ext.ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as McpWireFrame;

      if (frame.type === 'request') {
        seenRequests.push(frame);

        if (seenRequests.length === 3) {
          allReceivedResolve?.();
        }
      }
    });

    const clientAReplyPromise = waitForFrame(clientA.ws);
    const clientBReplyPromise = waitForFrame(clientB.ws);
    const hubReplyPromise = hub.invokeExtension('get_dossier', { source: 'hub' }, 5_000);

    sendJson(clientA.ws, {
      type: 'request',
      requestId: 'same-id',
      method: 'list_tabs',
      params: { source: 'clientA' },
      timeoutMs: 5_000,
    });

    sendJson(clientB.ws, {
      type: 'request',
      requestId: 'same-id',
      method: 'get_page_state',
      params: { source: 'clientB' },
      timeoutMs: 5_000,
    });

    await allReceived;

    for (const req of [...seenRequests].reverse()) {
      sendJson(ext.ws, {
        type: 'response',
        requestId: req.requestId,
        ok: true,
        data: { echo: req.params?.source, method: req.method },
      });
    }

    const [clientAReply, clientBReply, hubReply] = await Promise.all([
      clientAReplyPromise,
      clientBReplyPromise,
      hubReplyPromise,
    ]);

    expect(clientAReply).toEqual({
      type: 'response',
      requestId: 'same-id',
      ok: true,
      data: { echo: 'clientA', method: 'list_tabs' },
    });

    expect(clientBReply).toEqual({
      type: 'response',
      requestId: 'same-id',
      ok: true,
      data: { echo: 'clientB', method: 'get_page_state' },
    });

    expect(hubReply).toEqual({
      ok: true,
      data: { echo: 'hub', method: 'get_dossier' },
    });
  });

  it('replaces an older extension socket cleanly when a new extension authenticates', async () => {
    const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

    const oldExt = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    const oldClosed = waitForClose(oldExt.ws);

    const oldRequestSeen = new Promise<void>((resolve) => {
      oldExt.ws.on('message', (raw) => {
        const frame = JSON.parse(rawToText(raw)) as McpWireFrame;

        if (frame.type === 'request') {
          resolve();
        }
      });
    });

    const staleCallPromise = hub.invokeExtension('list_tabs', undefined, 5_000);

    await oldRequestSeen;

    const newExt = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    await oldClosed;

    const staleResult = await staleCallPromise;

    expect(staleResult).toMatchObject({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED' },
    });

    expect(hub.isExtensionConnected()).toBe(true);

    const newRequestPromise = waitForFrame(newExt.ws);
    const freshCallPromise = hub.invokeExtension('list_tabs', undefined, 5_000);

    const incoming = await newRequestPromise;

    expect(incoming.type).toBe('request');

    if (incoming.type === 'request') {
      sendJson(newExt.ws, {
        type: 'response',
        requestId: incoming.requestId,
        ok: true,
        data: { from: 'new-extension' },
      });
    }

    expect(await freshCallPromise).toEqual({ ok: true, data: { from: 'new-extension' } });
  });

  it('immediately fails in-flight RPCs with EXTENSION_NOT_CONNECTED when extension drops', async () => {
    const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

    const ext = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    const client = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    let requestCount = 0;
    let bothSeenResolve: (() => void) | null = null;

    const bothSeen = new Promise<void>((resolve) => {
      bothSeenResolve = resolve;
    });

    ext.ws.on('message', (raw) => {
      const frame = JSON.parse(rawToText(raw)) as McpWireFrame;

      if (frame.type === 'request') {
        requestCount += 1;

        if (requestCount === 2) {
          bothSeenResolve?.();
        }
      }
    });

    const clientReplyPromise = waitForFrame(client.ws);
    const hubReplyPromise = hub.invokeExtension('list_tabs', undefined, 5_000);

    sendJson(client.ws, {
      type: 'request',
      requestId: 'drop-1',
      method: 'get_page_state',
      timeoutMs: 5_000,
    });

    await bothSeen;

    ext.ws.terminate();

    const [clientReply, hubReply] = await Promise.all([clientReplyPromise, hubReplyPromise]);

    expect(hubReply).toMatchObject({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED' },
    });

    expect(clientReply).toMatchObject({
      type: 'response',
      requestId: 'drop-1',
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED' },
    });

    expect(hub.isExtensionConnected()).toBe(false);
  });

  it('locks pairing on first pair, serves RPCs on same socket, and rejects subsequent pairs from any origin', async () => {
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
      diffOriginAttempt.reply.type === 'pair_error' ? diffOriginAttempt.reply.message : '';

    expect(diffMessage).toContain('npx -y @judexlabs/inquest-mcp --reset-pairing');

    expect(diffMessage).not.toContain('judex-mcp --reset-pairing');
    expect(diffMessage).not.toContain('run inquest-mcp --reset-pairing');

    expect(Buffer.byteLength(diffMessage, 'utf8')).toBeLessThanOrEqual(123);

    expect((await waitForClose(diffOriginAttempt.ws)).code).toBe(MCP_WS_CLOSE_PAIRING_LOCKED);

    const sameOriginAttempt = await connectPaired(hub.port, EXT_ORIGIN);

    expect(sameOriginAttempt.reply).toMatchObject({
      type: 'pair_error',
      code: 'PAIRING_LOCKED',
    });

    const sameMessage =
      sameOriginAttempt.reply.type === 'pair_error' ? sameOriginAttempt.reply.message : '';

    expect(sameMessage).toContain('npx -y @judexlabs/inquest-mcp --reset-pairing');

    expect(sameMessage).not.toContain('judex-mcp --reset-pairing');
    expect(sameMessage).not.toContain('run inquest-mcp --reset-pairing');

    expect(Buffer.byteLength(sameMessage, 'utf8')).toBeLessThanOrEqual(123);

    expect((await waitForClose(sameOriginAttempt.ws)).code).toBe(MCP_WS_CLOSE_PAIRING_LOCKED);

    const wrongOriginAuth = await connectAuthenticated(
      hub.port,
      'extension',
      TEST_TOKEN,
      EXT_ORIGIN_B,
    );

    expect(wrongOriginAuth.authReply).toMatchObject({ type: 'auth_error', code: 'AUTH_FAILED' });

    expect((await waitForClose(wrongOriginAuth.ws)).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    const incomingPromise = waitForFrame(first.ws);
    const rpcPromise = hub.invokeExtension('list_tabs', undefined, 5_000);

    const incoming = await incomingPromise;

    expect(incoming.type).toBe('request');

    if (incoming.type === 'request') {
      sendJson(first.ws, {
        type: 'response',
        requestId: incoming.requestId,
        ok: true,
        data: { tabs: [] },
      });
    }

    expect(await rpcPromise).toEqual({ ok: true, data: { tabs: [] } });
  });

  it('rejects pair with wrong protocolVersion with 4003 and leaves store unpaired', async () => {
    const configStore = createTestStore();

    const hub = trackHub(await createBridgeHub({ configStore }));

    const attempt = await connectPaired(hub.port, EXT_ORIGIN, 1);

    expect(attempt.reply).toMatchObject({
      type: 'pair_error',
      code: 'PROTOCOL_MISMATCH',
    });

    expect((await waitForClose(attempt.ws)).code).toBe(MCP_WS_CLOSE_PROTOCOL_MISMATCH);

    expect(configStore.load().pairedExtensionOrigin).toBeNull();
  });

  it('rotates token and unlocks pairing on authenticated unpair so another extension can pair', async () => {
    const configStore = createTestStore();

    const hub = trackHub(await createBridgeHub({ configStore }));

    const extA = await connectPaired(hub.port, EXT_ORIGIN);

    const replyPromise = waitForFrame(extA.ws);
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

  it('actively revokes a connected extension on RPC after external unpairAndRotate', async () => {
    const configStore = createTestStore();

    const hub = trackHub(await createBridgeHub({ configStore }));

    const ext = await connectPaired(hub.port, EXT_ORIGIN);

    const revokedFramePromise = waitForFrame(ext.ws);
    const revokedClosePromise = waitForClose(ext.ws);

    configStore.unpairAndRotate();

    const rpcResult = await hub.invokeExtension('list_tabs', undefined, 5_000);

    expect(rpcResult).toMatchObject({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED' },
    });

    expect(await revokedFramePromise).toMatchObject({
      type: 'auth_error',
      code: 'AUTH_FAILED',
    });

    expect((await revokedClosePromise).code).toBe(MCP_WS_CLOSE_AUTH_FAILED);

    expect(hub.isExtensionConnected()).toBe(false);
  });

  it('actively revokes a connected extension on heartbeat when backing config file is deleted', async () => {
    const homeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'inquest-mcp-revoke-'));

    tempDirs.push(homeDir);

    const configStore = createFileBridgeConfigStore({ homeDir });

    const hub = trackHub(await createBridgeHub({ configStore, port: 0, heartbeatMs: 40 }));

    const ext = await connectPaired(hub.port, EXT_ORIGIN);

    const revokedFramePromise = waitForFrame(ext.ws);
    const revokedClosePromise = waitForClose(ext.ws);

    await fs.rm(configStore.configPath, { force: true });

    expect(await revokedFramePromise).toMatchObject({
      type: 'auth_error',
      code: 'AUTH_FAILED',
    });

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

    const incomingPromise = waitForFrame(pairedExt.ws);
    const rpcPromise = hub.invokeExtension('list_tabs', undefined, 5_000);

    const incoming = await incomingPromise;

    expect(incoming.type).toBe('request');

    if (incoming.type === 'request') {
      sendJson(pairedExt.ws, {
        type: 'response',
        requestId: incoming.requestId,
        ok: true,
        data: { intact: true },
      });
    }

    expect(await rpcPromise).toEqual({ ok: true, data: { intact: true } });

    expect(configStore.load()).toMatchObject({
      token: TEST_TOKEN,
      pairedExtensionOrigin: EXT_ORIGIN,
    });
  });

  it('survives synchronous configStore I/O errors during pair, auth, unpair, RPC, and heartbeat without leaking details', async () => {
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

      const rpcError = await hub.invokeExtension('list_tabs', undefined, 5_000);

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

      const pingFrame = await new Promise<McpWireFrame>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Expected heartbeat ping after recovery')),
          500,
        );

        const onMessage = (raw: WebSocket.RawData) => {
          const frame = JSON.parse(rawToText(raw)) as McpWireFrame;

          if (frame.type === 'ping') {
            clearTimeout(timer);

            ext.ws.off('message', onMessage);

            resolve(frame);
          }
        };

        ext.ws.on('message', onMessage);
      });

      expect(pingFrame.type).toBe('ping');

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

  it('forwards extension capabilities in auth_ok and pair_ok, and defaults to [] for 0.1.0 extensions', async () => {
    const hub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

    expect(hub.getExtensionCapabilities()).toEqual([]);

    const legacyWs = trackSocket(
      new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
    );

    await waitForOpen(legacyWs);

    const legacyReplyPromise = waitForFrame(legacyWs);

    sendJson(legacyWs, {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: TEST_TOKEN,
      role: 'extension',
    });

    const legacyReply = await legacyReplyPromise;

    expect(legacyReply).toEqual({
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: hub.hubId,
      extensionConnected: true,
      capabilities: [],
    });

    expect(hub.getExtensionCapabilities()).toEqual([]);

    const caps = ['design-spec', 'review-notes', 'verdict-diff', 'shadow-dom'];

    const modernWs = trackSocket(
      new WebSocket(`ws://127.0.0.1:${hub.port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
    );

    await waitForOpen(modernWs);

    const modernReplyPromise = waitForFrame(modernWs);

    sendJson(modernWs, {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: TEST_TOKEN,
      role: 'extension',
      capabilities: caps,
    });

    const modernReply = await modernReplyPromise;

    expect(modernReply).toEqual({
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: hub.hubId,
      extensionConnected: true,
      capabilities: caps,
    });

    expect(hub.getExtensionCapabilities()).toEqual(caps);

    const client = await connectAuthenticated(hub.port, 'client', TEST_TOKEN);

    expect(client.authReply).toEqual({
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: hub.hubId,
      extensionConnected: true,
      capabilities: caps,
    });

    const closedPromise = waitForClose(modernWs);

    modernWs.close();

    await closedPromise;

    await expect.poll(() => hub.getExtensionCapabilities(), { timeout: 1_000 }).toEqual([]);

    const pairHub = trackHub(await createBridgeHub({ configStore: createTestStore() }));

    const pairWs = trackSocket(
      new WebSocket(`ws://127.0.0.1:${pairHub.port}/extension`, {
        headers: { Origin: EXT_ORIGIN },
      }),
    );

    await waitForOpen(pairWs);

    const pairReplyPromise = waitForFrame(pairWs);

    sendJson(pairWs, {
      type: 'pair',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      capabilities: ['design-spec', 'review-notes'],
    });

    expect(await pairReplyPromise).toEqual({
      type: 'pair_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: TEST_TOKEN,
      hubId: pairHub.hubId,
      extensionConnected: true,
      capabilities: ['design-spec', 'review-notes'],
    });

    expect(pairHub.getExtensionCapabilities()).toEqual(['design-spec', 'review-notes']);
  });
});
