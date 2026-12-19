import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_MCP_BRIDGE_PORT,
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type McpWireFrame,
} from '@judexlabs/browser-extension-protocol';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import WebSocket from 'ws';
import { isAllowedClientOrigin, isAllowedExtensionOrigin, verifyTokenTimingSafe } from './auth.ts';
import { resolveMcpBridgeConfig } from './config.ts';
import { createBridgeHub, type BridgeHub } from './hub.ts';

const TEST_TOKEN = 'secret-test-token-12345';
const EXT_ORIGIN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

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
  it('allows only chrome-extension origins for /extension', () => {
    expect(isAllowedExtensionOrigin(EXT_ORIGIN)).toBe(true);

    expect(isAllowedExtensionOrigin(undefined)).toBe(false);

    expect(isAllowedExtensionOrigin('https://evil.com')).toBe(false);

    expect(isAllowedExtensionOrigin('http://127.0.0.1:3000')).toBe(false);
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

describe('resolveMcpBridgeConfig', () => {
  it('applies precedence env > flag > file > default', async () => {
    const homeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'judex-mcp-config-'));

    tempDirs.push(homeDir);

    const configPath = path.join(homeDir, '.judex', 'mcp-bridge.json');

    expect(resolveMcpBridgeConfig([], {}, homeDir)).toEqual({
      port: DEFAULT_MCP_BRIDGE_PORT,
      token: '',
      configPath,
    });

    await fs.mkdir(path.dirname(configPath), { recursive: true });

    await fs.writeFile(configPath, JSON.stringify({ port: 18001, token: 'file-token' }), 'utf8');

    expect(resolveMcpBridgeConfig([], {}, homeDir)).toEqual({
      port: 18001,
      token: 'file-token',
      configPath,
    });

    expect(
      resolveMcpBridgeConfig(['--port', '18002', '--token', 'flag-token'], {}, homeDir),
    ).toEqual({
      port: 18002,
      token: 'flag-token',
      configPath,
    });

    expect(resolveMcpBridgeConfig(['--port=18003', '--token=eq-token'], {}, homeDir)).toEqual({
      port: 18003,
      token: 'eq-token',
      configPath,
    });

    expect(
      resolveMcpBridgeConfig(
        ['--port', '18002', '--token', 'flag-token'],
        { JUDEX_MCP_PORT: '18004', JUDEX_MCP_TOKEN: 'env-token' },
        homeDir,
      ),
    ).toEqual({
      port: 18004,
      token: 'env-token',
      configPath,
    });
  });
});

describe('createBridgeHub', () => {
  it('binds to 127.0.0.1 ephemeral port and guards upgrade origins with 403', async () => {
    const hub = trackHub(await createBridgeHub({ port: 0, token: TEST_TOKEN }));

    expect(hub.port).toBeGreaterThan(0);

    expect(hub.hubId.length).toBeGreaterThan(0);

    expect(hub.isExtensionConnected()).toBe(false);

    expect(await expectUpgradeHttpStatus(hub.port, '/extension')).toBe(403);

    expect(await expectUpgradeHttpStatus(hub.port, '/extension', 'https://evil.com')).toBe(403);

    expect(await expectUpgradeHttpStatus(hub.port, '/client', 'https://evil.com')).toBe(403);
  });

  it('closes unauthenticated sockets after authTimeoutMs', async () => {
    const hub = trackHub(await createBridgeHub({ port: 0, token: TEST_TOKEN, authTimeoutMs: 40 }));

    const ws = trackSocket(new WebSocket(`ws://127.0.0.1:${hub.port}/client`));

    await waitForOpen(ws);

    const closed = await waitForClose(ws);

    expect(closed.code).toBe(MCP_WS_CLOSE_AUTH_FAILED);
  });

  it('rejects wrong token with 4001 and wrong protocolVersion with 4003', async () => {
    const hub = trackHub(await createBridgeHub({ port: 0, token: TEST_TOKEN }));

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
    const hub = trackHub(await createBridgeHub({ port: 0, token: TEST_TOKEN }));

    const ext = await connectAuthenticated(hub.port, 'extension', TEST_TOKEN, EXT_ORIGIN);

    expect(ext.authReply).toMatchObject({
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId: hub.hubId,
      extensionConnected: true,
    });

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
    const hub = trackHub(await createBridgeHub({ port: 0, token: TEST_TOKEN }));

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
    const hub = trackHub(await createBridgeHub({ port: 0, token: TEST_TOKEN }));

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
});
