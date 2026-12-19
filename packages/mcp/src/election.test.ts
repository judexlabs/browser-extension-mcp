import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type McpWireFrame,
} from '@judexlabs/browser-extension-protocol';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import WebSocket, { WebSocketServer } from 'ws';
import { createBridgeTransport, type BridgeTransport } from './election.ts';

const TEST_TOKEN = 'election-secret-token';
const EXT_ORIGIN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop';

const activeTransports: BridgeTransport[] = [];
const activeSockets: WebSocket[] = [];
const activeServers: http.Server[] = [];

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

async function connectEchoExtension(port: number, token: string, label: string) {
  const ws = trackSocket(
    new WebSocket(`ws://127.0.0.1:${port}/extension`, { headers: { Origin: EXT_ORIGIN } }),
  );

  await waitForOpen(ws);

  const authReplyPromise = waitForFrame(ws);

  sendJson(ws, {
    type: 'auth',
    protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
    token,
    role: 'extension',
  });

  const authReply = await authReplyPromise;

  expect(authReply).toMatchObject({ type: 'auth_ok', extensionConnected: true });

  ws.on('message', (raw) => {
    const frame = JSON.parse(rawToText(raw)) as McpWireFrame;

    if (frame.type === 'request') {
      sendJson(ws, {
        type: 'response',
        requestId: frame.requestId,
        ok: true,
        data: { label, method: frame.method, params: frame.params },
      });
    }
  });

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
});

describe('createBridgeTransport', () => {
  it('elects first instance as hub and second as relay, both invoking extension RPCs', async () => {
    const port = await allocateFreePort();

    const first = trackTransport(
      createBridgeTransport({
        port,
        token: TEST_TOKEN,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    const second = trackTransport(
      createBridgeTransport({
        port,
        token: TEST_TOKEN,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    await first.start();

    expect(first.getRole()).toBe('hub');

    await second.start();

    expect(second.getRole()).toBe('relay');

    await connectEchoExtension(port, TEST_TOKEN, 'ext-1');

    const [firstResult, secondResult] = await Promise.all([
      first.invoke('list_tabs', { caller: 'first' }, 5_000),
      second.invoke('get_page_state', { caller: 'second' }, 5_000),
    ]);

    expect(firstResult).toEqual({
      ok: true,
      data: { label: 'ext-1', method: 'list_tabs', params: { caller: 'first' } },
    });

    expect(secondResult).toEqual({
      ok: true,
      data: { label: 'ext-1', method: 'get_page_state', params: { caller: 'second' } },
    });
  });

  it('promotes surviving relay to hub after jitter when first hub closes', async () => {
    const port = await allocateFreePort();

    const first = trackTransport(
      createBridgeTransport({
        port,
        token: TEST_TOKEN,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    const second = trackTransport(
      createBridgeTransport({
        port,
        token: TEST_TOKEN,
        failoverDelayRangeMs: [10, 40],
      }),
    );

    await first.start();

    await second.start();

    expect(first.getRole()).toBe('hub');

    expect(second.getRole()).toBe('relay');

    await first.close();

    await expect.poll(() => second.getRole(), { timeout: 2_000, interval: 10 }).toBe('hub');

    await connectEchoExtension(port, TEST_TOKEN, 'ext-after-failover');

    const result = await second.invoke('get_dossier', { after: true }, 5_000);

    expect(result).toEqual({
      ok: true,
      data: { label: 'ext-after-failover', method: 'get_dossier', params: { after: true } },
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
        const frame = JSON.parse(rawToText(raw)) as McpWireFrame;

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

  it('latches auth_mismatch, stops retrying, and returns AUTH_FAILED on wrong token', async () => {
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
        port,
        token: 'wrong-token',
        failoverDelayRangeMs: [10, 20],
      }),
    );

    await relay.start();

    expect(relay.getRole()).toBe('auth_mismatch');

    expect(server.getClientConnections()).toBe(1);

    const callResult = await relay.invoke('list_tabs', undefined, 5_000);

    expect(callResult).toMatchObject({
      ok: false,
      error: { code: 'AUTH_FAILED' },
    });

    await verifyNoRetryAfterWindow(port);

    expect(server.getClientConnections()).toBe(2);

    expect(relay.getRole()).toBe('auth_mismatch');
  });

  it('latches protocol_mismatch, stops retrying, and returns PROTOCOL_MISMATCH', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    const port = await allocateFreePort();

    const server = await startAuthRejectingServer(
      port,
      'PROTOCOL_MISMATCH',
      MCP_WS_CLOSE_PROTOCOL_MISMATCH,
      'Protocol version mismatch.',
    );

    const relay = trackTransport(
      createBridgeTransport({
        port,
        token: 'mismatch-token',
        failoverDelayRangeMs: [10, 20],
      }),
    );

    await relay.start();

    expect(relay.getRole()).toBe('protocol_mismatch');

    expect(server.getClientConnections()).toBe(1);

    const callResult = await relay.invoke('list_tabs', undefined, 5_000);

    expect(callResult).toMatchObject({
      ok: false,
      error: { code: 'PROTOCOL_MISMATCH' },
    });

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
        port,
        token: TEST_TOKEN,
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
});
