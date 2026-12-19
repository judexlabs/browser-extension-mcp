import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type McpRpcError,
  type McpRpcMethod,
} from '@judexlabs/browser-extension-protocol';
import WebSocket, { WebSocketServer } from 'ws';
import {
  isAllowedClientOrigin,
  isAllowedExtensionOrigin,
  parseMcpWireFrame,
  sendMcpWireFrame,
  verifyTokenTimingSafe,
} from './auth.ts';

const DEFAULT_AUTH_TIMEOUT_MS = 5_000;
const DEFAULT_HEARTBEAT_MS = 20_000;
const DEFAULT_RPC_TIMEOUT_MS = 30_000;
const MAX_PAYLOAD_BYTES = 32 * 1024 * 1024;
const CLOSE_GRACE_MS = 250;

export type BridgeRpcResult = { ok: true; data: unknown } | { ok: false; error: McpRpcError };

export interface BridgeHubOptions {
  port: number;
  token: string;
  authTimeoutMs?: number;
  heartbeatMs?: number;
}

export interface BridgeHub {
  readonly port: number;
  readonly hubId: string;
  isExtensionConnected: () => boolean;
  invokeExtension: (
    method: McpRpcMethod,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ) => Promise<BridgeRpcResult>;
  close: () => Promise<void>;
}

interface PendingRequest {
  targetExtension: WebSocket;
  clientSocket?: WebSocket;
  timer: ReturnType<typeof setTimeout>;
  resolve: (result: BridgeRpcResult) => void;
}

type SocketTimer = ReturnType<typeof setTimeout>;

function rejectUpgrade(
  socket: { write: (data: string) => void; destroy: () => void },
  status: string,
) {
  socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);

  socket.destroy();
}

function clearTimer(
  timers: Map<WebSocket, SocketTimer>,
  ws: WebSocket,
  stop: (t: SocketTimer) => void,
) {
  const timer = timers.get(ws);

  if (timer !== undefined) {
    stop(timer);

    timers.delete(ws);
  }
}

export async function createBridgeHub(options: BridgeHubOptions) {
  const authTimeoutMs = options.authTimeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS;
  const heartbeatMs = options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS;
  const hubId = crypto.randomUUID();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });
  const allSockets = new Set<WebSocket>();
  const authTimers = new Map<WebSocket, SocketTimer>();
  const heartbeatTimers = new Map<WebSocket, SocketTimer>();
  const pending = new Map<string, PendingRequest>();

  let extensionSocket: WebSocket | null = null;
  let closed = false;
  let closePromise: Promise<void> | null = null;

  const server = http.createServer((_req, res) => {
    res.writeHead(404);

    res.end();
  });

  const isExtensionConnected = () =>
    extensionSocket !== null && extensionSocket.readyState === WebSocket.OPEN;

  function settlePending(wireRequestId: string, result: BridgeRpcResult) {
    const entry = pending.get(wireRequestId);

    if (entry === undefined) {
      return;
    }

    pending.delete(wireRequestId);

    clearTimeout(entry.timer);

    entry.resolve(result);
  }

  function failPendingForExtension(targetExtension: WebSocket | null, message: string) {
    const errorResult: BridgeRpcResult = {
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED', message },
    };

    for (const [id, entry] of pending) {
      if (targetExtension === null || entry.targetExtension === targetExtension) {
        settlePending(id, errorResult);
      }
    }
  }

  function clearPendingForClient(clientSocket: WebSocket) {
    for (const [id, entry] of pending) {
      if (entry.clientSocket === clientSocket) {
        clearTimeout(entry.timer);

        pending.delete(id);
      }
    }
  }

  function startHeartbeat(ws: WebSocket) {
    clearTimer(heartbeatTimers, ws, clearInterval);

    const timer = setInterval(() => {
      if (closed || ws.readyState !== WebSocket.OPEN) {
        clearTimer(heartbeatTimers, ws, clearInterval);

        return;
      }

      sendMcpWireFrame(ws, { type: 'ping', ts: Date.now() });
    }, heartbeatMs);

    timer.unref();

    heartbeatTimers.set(ws, timer);
  }

  function failAuth(
    ws: WebSocket,
    code: 'AUTH_FAILED' | 'PROTOCOL_MISMATCH',
    closeCode: number,
    message: string,
  ) {
    clearTimer(authTimers, ws, clearTimeout);

    sendMcpWireFrame(ws, { type: 'auth_error', code, message });

    ws.close(closeCode, message);
  }

  function dispatchToExtension(
    method: McpRpcMethod,
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    resolve: (result: BridgeRpcResult) => void,
    clientSocket?: WebSocket,
  ) {
    const targetExtension = extensionSocket;

    if (closed || targetExtension === null || targetExtension.readyState !== WebSocket.OPEN) {
      resolve({
        ok: false,
        error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Extension is not connected.' },
      });

      return;
    }

    const effectiveTimeoutMs =
      Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_RPC_TIMEOUT_MS;

    const wireRequestId = crypto.randomUUID();

    const timer = setTimeout(() => {
      settlePending(wireRequestId, {
        ok: false,
        error: { code: 'TIMEOUT', message: `RPC ${method} timed out.` },
      });
    }, effectiveTimeoutMs);

    timer.unref();

    pending.set(wireRequestId, { targetExtension, clientSocket, timer, resolve });

    const sent = sendMcpWireFrame(targetExtension, {
      type: 'request',
      requestId: wireRequestId,
      method,
      ...(params === undefined ? {} : { params }),
      timeoutMs: effectiveTimeoutMs,
    });

    if (!sent) {
      settlePending(wireRequestId, {
        ok: false,
        error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Extension socket is unavailable.' },
      });
    }
  }

  function invokeExtension(
    method: McpRpcMethod,
    params?: Record<string, unknown>,
    timeoutMs = DEFAULT_RPC_TIMEOUT_MS,
  ) {
    return new Promise<BridgeRpcResult>((resolve) => {
      dispatchToExtension(method, params, timeoutMs, resolve);
    });
  }

  function completeAuth(ws: WebSocket, role: 'extension' | 'client') {
    clearTimer(authTimers, ws, clearTimeout);

    if (role === 'extension') {
      const previous = extensionSocket;

      extensionSocket = ws;

      if (previous !== null && previous !== ws) {
        clearTimer(heartbeatTimers, previous, clearInterval);

        failPendingForExtension(previous, 'Extension replaced by newer connection.');

        previous.close(1000, 'Replaced by new extension connection');
      }
    }

    startHeartbeat(ws);

    sendMcpWireFrame(ws, {
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId,
      extensionConnected: isExtensionConnected(),
    });
  }

  function handleUnauthenticated(
    ws: WebSocket,
    role: 'extension' | 'client',
    frame: ReturnType<typeof parseMcpWireFrame>,
  ) {
    if (frame === null || frame.type !== 'auth') {
      failAuth(ws, 'AUTH_FAILED', MCP_WS_CLOSE_AUTH_FAILED, 'Authentication required.');

      return false;
    }

    if (frame.protocolVersion !== MCP_BRIDGE_PROTOCOL_VERSION) {
      failAuth(
        ws,
        'PROTOCOL_MISMATCH',
        MCP_WS_CLOSE_PROTOCOL_MISMATCH,
        'Protocol version mismatch.',
      );

      return false;
    }

    if (frame.role !== role || !verifyTokenTimingSafe(options.token, frame.token)) {
      failAuth(ws, 'AUTH_FAILED', MCP_WS_CLOSE_AUTH_FAILED, 'Authentication failed.');

      return false;
    }

    completeAuth(ws, role);

    return true;
  }

  function handleAuthenticated(
    ws: WebSocket,
    role: 'extension' | 'client',
    frame: ReturnType<typeof parseMcpWireFrame>,
  ) {
    if (frame === null) {
      return;
    }

    if (frame.type === 'ping') {
      sendMcpWireFrame(ws, { type: 'pong', ts: frame.ts });

      return;
    }

    if (role === 'extension' && frame.type === 'response') {
      const entry = pending.get(frame.requestId);

      if (entry !== undefined && entry.targetExtension === ws) {
        settlePending(
          frame.requestId,
          frame.ok ? { ok: true, data: frame.data } : { ok: false, error: frame.error },
        );
      }

      return;
    }

    if (role === 'client' && frame.type === 'request') {
      const requestId = frame.requestId;

      dispatchToExtension(
        frame.method,
        frame.params,
        frame.timeoutMs,
        (result) =>
          sendMcpWireFrame(
            ws,
            result.ok
              ? { type: 'response', requestId, ok: true, data: result.data }
              : { type: 'response', requestId, ok: false, error: result.error },
          ),
        ws,
      );
    }
  }

  function handleConnection(ws: WebSocket, role: 'extension' | 'client') {
    allSockets.add(ws);

    let authenticated = false;

    const authTimer = setTimeout(() => {
      if (!authenticated) {
        ws.close(MCP_WS_CLOSE_AUTH_FAILED, 'Authentication timeout');
      }
    }, authTimeoutMs);

    authTimer.unref();

    authTimers.set(ws, authTimer);

    ws.on('error', () => ws.terminate());

    ws.on('close', () => {
      clearTimer(authTimers, ws, clearTimeout);

      clearTimer(heartbeatTimers, ws, clearInterval);

      allSockets.delete(ws);

      if (role === 'client') {
        clearPendingForClient(ws);
      } else if (extensionSocket === ws) {
        extensionSocket = null;

        failPendingForExtension(ws, 'Extension disconnected.');
      }
    });

    ws.on('message', (raw, isBinary) => {
      if (isBinary) {
        if (!authenticated) {
          failAuth(ws, 'AUTH_FAILED', MCP_WS_CLOSE_AUTH_FAILED, 'Binary auth frame rejected.');
        }

        return;
      }

      const frame = parseMcpWireFrame(raw);

      if (!authenticated) {
        authenticated = handleUnauthenticated(ws, role, frame);

        return;
      }

      handleAuthenticated(ws, role, frame);
    });
  }

  server.on('upgrade', (req, socket, head) => {
    let pathname: string;

    try {
      pathname = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
    } catch {
      rejectUpgrade(socket, '400 Bad Request');

      return;
    }

    const origin = req.headers.origin;
    const role = pathname === '/extension' ? 'extension' : pathname === '/client' ? 'client' : null;

    if (role === null) {
      rejectUpgrade(socket, '404 Not Found');

      return;
    }

    const allowed =
      role === 'extension' ? isAllowedExtensionOrigin(origin) : isAllowedClientOrigin(origin);

    if (!allowed) {
      rejectUpgrade(socket, '403 Forbidden');

      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => handleConnection(ws, role));
  });

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      server.off('listening', onListening);

      reject(error);
    };

    const onListening = () => {
      server.off('error', onError);

      resolve();
    };

    server.once('error', onError).once('listening', onListening).listen(options.port, '127.0.0.1');
  });

  function close() {
    if (closePromise !== null) {
      return closePromise;
    }

    closed = true;

    extensionSocket = null;

    failPendingForExtension(null, 'Bridge hub closed.');

    for (const timer of authTimers.values()) clearTimeout(timer);

    authTimers.clear();

    for (const timer of heartbeatTimers.values()) clearInterval(timer);

    heartbeatTimers.clear();

    const socketsToClose = [...allSockets];

    for (const ws of socketsToClose) {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close(1001, 'Hub closing');
      }
    }

    const forceTimer = setTimeout(() => {
      for (const ws of socketsToClose) {
        if (ws.readyState !== WebSocket.CLOSED) ws.terminate();
      }
    }, CLOSE_GRACE_MS);

    forceTimer.unref();

    closePromise = new Promise<void>((resolve) => {
      wss.close(() => {
        server.close(() => {
          clearTimeout(forceTimer);

          resolve();
        });
      });
    });

    return closePromise;
  }

  return {
    port: (server.address() as AddressInfo).port,
    hubId,
    isExtensionConnected,
    invokeExtension,
    close,
  } satisfies BridgeHub;
}
