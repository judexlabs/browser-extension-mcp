import fs from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import WebSocket, { WebSocketServer } from 'ws';
import {
  createFileBridgeConfigStore,
  createMemoryBridgeConfigStore,
  type BridgeConfigStore,
} from './config.ts';
import { createBridgeTransport, type BridgeTransport } from './election.ts';
import { loadBootstrapTools, loadToolsCache } from './tools-cache.ts';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type BridgeWireFrame,
  type McpToolDescriptor,
} from './wire.ts';

const TEST_TOKEN = 'election-secret-token';
const EXT_ORIGIN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

const CACHED_TOOLS: McpToolDescriptor[] = [
  {
    name: 'inquest_cached_tool',
    description: 'Cached tool from Hub.',
    inputSchema: { type: 'object', properties: {} },
  },
];

const UPDATED_TOOLS: McpToolDescriptor[] = [
  ...CACHED_TOOLS,
  {
    name: 'inquest_promoted_tool',
    description: 'Tool added after promotion.',
    inputSchema: { type: 'object', properties: {} },
  },
];

const activeTransports: BridgeTransport[] = [];
const activeSockets: WebSocket[] = [];
const activeServers: http.Server[] = [];
const tempDirs: string[] = [];

function trackTransport(transport: BridgeTransport) {
  activeTransports.push(transport);

  return transport;
}

function trackSocket(ws: WebSocket) {
  activeSockets.push(ws);

  return ws;
}

function allocateFreePort() {
  return new Promise<number>((resolve, reject) => {
    const server = http.createServer();

    server.once('error', reject);

    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo;

      server.close((closeErr) => {
        if (closeErr !== undefined) {
          reject(closeErr);

          return;
        }

        resolve(address.port);
      });
    });
  });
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

function sendJson(ws: WebSocket, payload: unknown) {
  ws.send(JSON.stringify(payload));
}

async function connectEchoExtension(
  port: number,
  token: string,
  label: string,
  tools: McpToolDescriptor[] = CACHED_TOOLS,
) {
  const ws = trackSocket(
    new WebSocket(`ws://127.0.0.1:${port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
  );

  await waitForOpen(ws);

  ws.on('message', (raw) => {
    const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

    if ('jsonrpc' in frame && 'method' in frame && 'id' in frame) {
      if (frame.method === 'tools/list') {
        sendJson(ws, { jsonrpc: '2.0', id: frame.id, result: { tools } });
      } else if (frame.method === 'tools/call') {
        sendJson(ws, {
          jsonrpc: '2.0',
          id: frame.id,
          result: { label, method: frame.method, params: frame.params },
        });
      }
    }
  });

  const authReplyPromise = new Promise<BridgeWireFrame>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for auth_ok')), 2_000);
    const onMessage = (raw: WebSocket.RawData) => {
      const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

      if (!('jsonrpc' in frame) && frame.type === 'auth_ok') {
        clearTimeout(timer);
        ws.off('message', onMessage);
        resolve(frame);
      }
    };

    ws.on('message', onMessage);
  });

  sendJson(ws, {
    type: 'auth',
    protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
    token,
    role: 'extension',
    clientVersion: '0.5.0',
  });

  const authReply = await authReplyPromise;

  expect(authReply).toMatchObject({ type: 'auth_ok', extensionConnected: true });

  return ws;
}

afterEach(async () => {
  vi.useRealTimers();

  for (const ws of activeSockets.splice(0)) {
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.terminate();
    }
  }

  for (const transport of activeTransports.splice(0)) {
    await transport.close();
  }

  for (const server of activeServers.splice(0)) {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }

  for (const dir of tempDirs.splice(0)) {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('createBridgeTransport', () => {
  it('elects first instance as hub and second as relay, both invoking tools/call over JSON-RPC 2.0', async () => {
    const port = await allocateFreePort();
    const configStore = createMemoryBridgeConfigStore({ port, token: TEST_TOKEN });

    const first = trackTransport(
      createBridgeTransport({
        configStore,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    const second = trackTransport(
      createBridgeTransport({
        configStore,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    await first.start();

    expect(first.getRole()).toBe('hub');

    await second.start();

    expect(second.getRole()).toBe('relay');

    await connectEchoExtension(port, TEST_TOKEN, 'ext-1');

    const [firstResult, secondResult] = await Promise.all([
      first.callTool('inquest_list_tabs', { caller: 'first' }, 5_000),
      second.callTool('inquest_get_page_state', { caller: 'second' }, 5_000),
    ]);

    expect(firstResult).toEqual({
      ok: true,
      result: {
        label: 'ext-1',
        method: 'tools/call',
        params: { name: 'inquest_list_tabs', arguments: { caller: 'first' } },
      },
    });

    expect(secondResult).toEqual({
      ok: true,
      result: {
        label: 'ext-1',
        method: 'tools/call',
        params: { name: 'inquest_get_page_state', arguments: { caller: 'second' } },
      },
    });
  });

  it('promotes surviving relay to hub, loads tools-cache.json before accepting connections, and keeps listeners alive', async () => {
    const homeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'inquest-mcp-failover-cache-'));

    tempDirs.push(homeDir);

    const port = await allocateFreePort();
    const configStore = createFileBridgeConfigStore({ homeDir });
    const token = configStore.load().token;

    const first = trackTransport(
      createBridgeTransport({
        configStore,
        port,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    const second = trackTransport(
      createBridgeTransport({
        configStore,
        port,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    let notifiedOnSecond = 0;

    second.onToolsListChanged(() => {
      notifiedOnSecond += 1;
    });

    await first.start();
    await second.start();

    expect(first.getRole()).toBe('hub');
    expect(second.getRole()).toBe('relay');

    const ext1 = await connectEchoExtension(port, token, 'ext-before', CACHED_TOOLS);

    await expect.poll(() => notifiedOnSecond, { timeout: 2_000, interval: 10 }).toBe(1);

    expect(await second.listTools()).toEqual(CACHED_TOOLS);

    expect(loadToolsCache(homeDir)?.tools).toEqual(CACHED_TOOLS);

    ext1.terminate();

    await first.close();

    await expect.poll(() => second.getRole(), { timeout: 2_000, interval: 10 }).toBe('hub');

    const probeClient = trackSocket(new WebSocket(`ws://127.0.0.1:${port}/client`));

    await waitForOpen(probeClient);

    const probeAuthReply = waitForFrame(probeClient);

    sendJson(probeClient, {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token,
      role: 'client',
    });

    expect(await probeAuthReply).toMatchObject({ type: 'auth_ok', extensionConnected: false });

    const probeListReply = waitForFrame(probeClient);

    sendJson(probeClient, { jsonrpc: '2.0', id: 'after-promote', method: 'tools/list' });

    expect(await probeListReply).toEqual({
      jsonrpc: '2.0',
      id: 'after-promote',
      result: { tools: CACHED_TOOLS },
    });

    await connectEchoExtension(port, token, 'ext-after-failover', UPDATED_TOOLS);

    await expect.poll(() => notifiedOnSecond, { timeout: 2_000, interval: 10 }).toBe(2);

    const result = await second.callTool('inquest_get_dossier', { after: true }, 5_000);

    expect(result).toEqual({
      ok: true,
      result: {
        label: 'ext-after-failover',
        method: 'tools/call',
        params: { name: 'inquest_get_dossier', arguments: { after: true } },
      },
    });
  });

  async function startAuthRejectingServer(
    port: number,
    code: 'AUTH_FAILED' | 'PROTOCOL_MISMATCH',
    closeCode: number,
    message: string,
  ) {
    let clientConnections = 0;

    const server = http.createServer();
    const wss = new WebSocketServer({ server });

    activeServers.push(server);

    wss.on('connection', (ws) => {
      clientConnections += 1;

      ws.on('message', (raw) => {
        const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

        if ('jsonrpc' in frame) {
          return;
        }

        if (frame.type === 'auth') {
          if (frame.token === TEST_TOKEN && frame.protocolVersion === MCP_BRIDGE_PROTOCOL_VERSION) {
            sendJson(ws, {
              type: 'auth_ok',
              protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
              hubId: 'fake-hub',
              extensionConnected: false,
            });
          } else {
            sendJson(ws, { type: 'auth_error', code, message });

            ws.close(closeCode, message);
          }
        } else if (frame.type === 'ping') {
          sendJson(ws, { type: 'pong', ts: frame.ts });
        }
      });
    });

    await new Promise<void>((resolve) => {
      server.listen(port, '127.0.0.1', () => resolve());
    });

    return { getClientConnections: () => clientConnections };
  }

  async function verifyNoRetryAfterWindow(port: number) {
    await vi.advanceTimersByTimeAsync(80);

    const probe = trackSocket(new WebSocket(`ws://127.0.0.1:${port}/client`));

    await waitForOpen(probe);

    const authPromise = waitForFrame(probe);

    sendJson(probe, {
      type: 'auth',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: TEST_TOKEN,
      role: 'client',
    });

    await authPromise;

    const pongPromise = waitForFrame(probe);

    sendJson(probe, { type: 'ping', ts: 123 });

    expect(await pongPromise).toEqual({ type: 'pong', ts: 123 });

    await vi.advanceTimersByTimeAsync(80);
  }

  it('latches auth_mismatch, stops retrying, returns AUTH_FAILED, and falls back to bootstrap tools', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    const port = await allocateFreePort();

    const server = await startAuthRejectingServer(
      port,
      'AUTH_FAILED',
      MCP_WS_CLOSE_AUTH_FAILED,
      'Invalid token.',
    );

    const relay = trackTransport(
      createBridgeTransport({
        configStore: createMemoryBridgeConfigStore({ port, token: 'wrong-token' }),
        failoverDelayRangeMs: [10, 20],
      }),
    );

    await relay.start();

    expect(relay.getRole()).toBe('auth_mismatch');

    expect(server.getClientConnections()).toBe(1);

    expect(await relay.callTool('inquest_list_tabs', undefined, 5_000)).toMatchObject({
      ok: false,
      error: { code: 'AUTH_FAILED' },
    });

    expect(await relay.listTools()).toEqual(loadBootstrapTools());

    await verifyNoRetryAfterWindow(port);

    expect(server.getClientConnections()).toBe(2);

    expect(relay.getRole()).toBe('auth_mismatch');
  });

  it('latches protocol_mismatch, stops retrying, and returns PROTOCOL_MISMATCH with upgrade hint', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    const port = await allocateFreePort();

    const server = await startAuthRejectingServer(
      port,
      'PROTOCOL_MISMATCH',
      MCP_WS_CLOSE_PROTOCOL_MISMATCH,
      'Protocol mismatch: update extension to 0.5.0+ and @judexlabs/inquest-mcp to 0.4.0+.',
    );

    const relay = trackTransport(
      createBridgeTransport({
        configStore: createMemoryBridgeConfigStore({ port, token: 'mismatch-token' }),
        failoverDelayRangeMs: [10, 20],
      }),
    );

    await relay.start();

    expect(relay.getRole()).toBe('protocol_mismatch');

    expect(server.getClientConnections()).toBe(1);

    const callResult = await relay.callTool('inquest_list_tabs', undefined, 5_000);

    expect(callResult).toMatchObject({
      ok: false,
      error: { code: 'PROTOCOL_MISMATCH' },
    });

    const failureMessage = callResult.ok ? '' : callResult.error.message;

    expect(failureMessage).toContain('0.5.0+');
    expect(failureMessage).toContain('0.4.0+');

    await verifyNoRetryAfterWindow(port);

    expect(server.getClientConnections()).toBe(2);

    expect(relay.getRole()).toBe('protocol_mismatch');
  });

  it('settles start() promptly when close() is called during initial failover wait', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    const port = await allocateFreePort();

    const server = http.createServer();
    const wss = new WebSocketServer({ server });

    activeServers.push(server);

    let initialDropDone: (() => void) | null = null;

    const initialDropped = new Promise<void>((resolve) => {
      initialDropDone = resolve;
    });

    wss.on('connection', (ws, req) => {
      req.socket.once('close', () => {
        initialDropDone?.();
      });

      ws.terminate();
    });

    await new Promise<void>((resolve) => {
      server.listen(port, '127.0.0.1', () => resolve());
    });

    const transport = trackTransport(
      createBridgeTransport({
        configStore: createMemoryBridgeConfigStore({ port, token: TEST_TOKEN }),
        failoverDelayRangeMs: [60_000, 120_000],
      }),
    );

    const startPromise = transport.start();

    await initialDropped;

    await new Promise<void>((resolve, reject) => {
      let ticks = 0;

      const timer = setInterval(() => {
        if (vi.getTimerCount() > 0) {
          clearInterval(timer);

          resolve();

          return;
        }

        ticks += 1;

        if (ticks >= 1_000) {
          clearInterval(timer);

          reject(new Error('Expected failover timer to be scheduled before close().'));
        }
      }, 1);
    });

    expect(vi.getTimerCount()).toBe(1);

    await transport.close();

    await startPromise;

    expect(transport.getRole()).toBe('stopped');

    expect(vi.getTimerCount()).toBe(0);
  });

  it('reloads rotated token from file-backed store when relay fails over to hub', async () => {
    const homeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'inquest-mcp-election-'));

    tempDirs.push(homeDir);

    const port = await allocateFreePort();
    const configStore = createFileBridgeConfigStore({ homeDir });
    const initialToken = configStore.load().token;

    const first = trackTransport(
      createBridgeTransport({ configStore, port, failoverDelayRangeMs: [10, 30] }),
    );

    const second = trackTransport(
      createBridgeTransport({ configStore, port, failoverDelayRangeMs: [10, 30] }),
    );

    await first.start();
    await second.start();

    expect(first.getRole()).toBe('hub');
    expect(second.getRole()).toBe('relay');

    const ext = trackSocket(
      new WebSocket(`ws://127.0.0.1:${port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
    );

    await waitForOpen(ext);

    const pairReplyPromise = waitForFrame(ext);

    sendJson(ext, { type: 'pair', protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION });

    expect(await pairReplyPromise).toMatchObject({ type: 'pair_ok', token: initialToken });

    const unpairReplyPromise = new Promise<BridgeWireFrame>((resolve) => {
      const onMessage = (raw: WebSocket.RawData) => {
        const frame = JSON.parse(rawToText(raw)) as BridgeWireFrame;

        if (!('jsonrpc' in frame) && frame.type === 'unpair_ok') {
          ext.off('message', onMessage);

          resolve(frame);
        }
      };

      ext.on('message', onMessage);
    });

    sendJson(ext, { type: 'unpair' });

    expect(await unpairReplyPromise).toEqual({ type: 'unpair_ok' });

    const rotatedToken = configStore.load().token;

    expect(rotatedToken).not.toBe(initialToken);

    await first.close();

    await expect.poll(() => second.getRole(), { timeout: 2_000, interval: 10 }).toBe('hub');

    const third = trackTransport(
      createBridgeTransport({ configStore, port, failoverDelayRangeMs: [10, 30] }),
    );

    await third.start();

    expect(third.getRole()).toBe('relay');

    await connectEchoExtension(port, rotatedToken, 'ext-rotated');

    expect(await third.callTool('inquest_list_tabs', undefined, 5_000)).toEqual({
      ok: true,
      result: {
        label: 'ext-rotated',
        method: 'tools/call',
        params: { name: 'inquest_list_tabs' },
      },
    });
  });

  it('retries once and authenticates as relay when token rotates mid-auth', async () => {
    const port = await allocateFreePort();

    const server = await startAuthRejectingServer(
      port,
      'AUTH_FAILED',
      MCP_WS_CLOSE_AUTH_FAILED,
      'Invalid token.',
    );

    let loadCount = 0;

    const racyStore: BridgeConfigStore = {
      configPath: 'memory://racy-mcp-bridge.json',
      port,
      load: () => {
        loadCount += 1;

        return {
          port,
          token: loadCount === 1 ? 'stale-token' : TEST_TOKEN,
          pairedExtensionOrigin: null,
        };
      },
      lockPairing: (origin) => ({ port, token: TEST_TOKEN, pairedExtensionOrigin: origin }),
      unpairAndRotate: () => ({ port, token: TEST_TOKEN, pairedExtensionOrigin: null }),
    };

    const relay = trackTransport(
      createBridgeTransport({
        configStore: racyStore,
        failoverDelayRangeMs: [10, 20],
      }),
    );

    await relay.start();

    expect(relay.getRole()).toBe('relay');

    expect(server.getClientConnections()).toBe(2);

    expect(loadCount).toBeGreaterThanOrEqual(3);
  });

  it('stays alive and schedules failover retry when configStore.load throws during connect or 4001 check', async () => {
    const port = await allocateFreePort();

    const server = await startAuthRejectingServer(
      port,
      'AUTH_FAILED',
      MCP_WS_CLOSE_AUTH_FAILED,
      'Invalid token.',
    );

    const makeEacces = () => {
      const error = new Error(
        `EACCES: secret-path-/tmp/fake-leak-${TEST_TOKEN}`,
      ) as NodeJS.ErrnoException;

      error.code = 'EACCES';

      return error;
    };

    let capturedStderr = '';
    const originalWrite = process.stderr.write.bind(process.stderr);

    process.stderr.write = ((chunk: string | Uint8Array) => {
      capturedStderr += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');

      return true;
    }) as typeof process.stderr.write;

    try {
      let connectLoads = 0;

      const connectFlakyStore: BridgeConfigStore = {
        configPath: 'memory://flaky-connect.json',
        port,
        load: () => {
          connectLoads += 1;

          if (connectLoads <= 2) {
            throw makeEacces();
          }

          return { port, token: TEST_TOKEN, pairedExtensionOrigin: null };
        },
        lockPairing: (origin) => ({ port, token: TEST_TOKEN, pairedExtensionOrigin: origin }),
        unpairAndRotate: () => ({ port, token: TEST_TOKEN, pairedExtensionOrigin: null }),
      };

      const relayA = trackTransport(
        createBridgeTransport({
          configStore: connectFlakyStore,
          failoverDelayRangeMs: [10, 20],
        }),
      );

      await relayA.start();

      expect(relayA.getRole()).toBe('relay');
      expect(connectLoads).toBe(3);

      let rotationLoads = 0;

      const rotationFlakyStore: BridgeConfigStore = {
        configPath: 'memory://flaky-rotation.json',
        port,
        load: () => {
          rotationLoads += 1;

          if (rotationLoads === 1) {
            return { port, token: 'stale-token', pairedExtensionOrigin: null };
          }

          if (rotationLoads === 2) {
            throw makeEacces();
          }

          return { port, token: TEST_TOKEN, pairedExtensionOrigin: null };
        },
        lockPairing: (origin) => ({ port, token: TEST_TOKEN, pairedExtensionOrigin: origin }),
        unpairAndRotate: () => ({ port, token: TEST_TOKEN, pairedExtensionOrigin: null }),
      };

      const relayB = trackTransport(
        createBridgeTransport({
          configStore: rotationFlakyStore,
          failoverDelayRangeMs: [10, 20],
        }),
      );

      await relayB.start();

      expect(relayB.getRole()).toBe('relay');
      expect(server.getClientConnections()).toBeGreaterThanOrEqual(3);
      expect(rotationLoads).toBeGreaterThanOrEqual(3);
      expect(capturedStderr).toContain('EACCES');
      expect(capturedStderr).not.toContain('secret-path-');
      expect(capturedStderr).not.toContain('fake-leak');
      expect(capturedStderr).not.toContain(TEST_TOKEN);
    } finally {
      process.stderr.write = originalWrite;
    }
  });
});
