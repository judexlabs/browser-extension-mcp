import crypto from 'node:crypto';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import WebSocket, { type WebSocketServer } from 'ws';
import { isAllowedClientOrigin, isAllowedExtensionOrigin, sendBridgeWireFrame } from './auth.ts';
import type { RelayResult } from './hub.ts';
import { MCP_WS_CLOSE_AUTH_FAILED } from './wire.ts';

type SocketTimer = ReturnType<typeof setTimeout>;

interface PendingRequest {
  targetExtension: WebSocket;
  clientSocket?: WebSocket;
  timer: SocketTimer;
  resolve: (result: RelayResult) => void;
}

export const HUB_MESSAGES = {
  pairingReset: 'Bridge pairing was reset on the host. Click Re-pair in Inquest Options #mcp.',
  pairingLocked:
    'Bridge is already paired. Unpair in the paired browser or run npx -y @judexlabs/inquest-mcp --reset-pairing.',
  protocolMismatch:
    'Protocol mismatch: update extension to 0.5.0+ and @judexlabs/inquest-mcp to 0.4.0+.',
  clientPairingForbidden: 'Pairing commands are only permitted from an extension connection.',
  configUnavailable: 'Bridge config unavailable.',
} as const;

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

export function createSocketControls(authTimeoutMs: number, heartbeatMs: number) {
  const authTimers = new Map<WebSocket, SocketTimer>();
  const heartbeatTimers = new Map<WebSocket, SocketTimer>();

  function clearSocketTimers(ws: WebSocket) {
    clearTimer(authTimers, ws, clearTimeout);

    clearTimer(heartbeatTimers, ws, clearInterval);
  }

  function clearAuthTimer(ws: WebSocket) {
    clearTimer(authTimers, ws, clearTimeout);
  }

  function clearHeartbeatTimer(ws: WebSocket) {
    clearTimer(heartbeatTimers, ws, clearInterval);
  }

  function startAuthTimeout(ws: WebSocket, isAuthenticated: () => boolean) {
    const authTimer = setTimeout(() => {
      if (!isAuthenticated()) {
        ws.close(MCP_WS_CLOSE_AUTH_FAILED, 'Authentication timeout');
      }
    }, authTimeoutMs);

    authTimer.unref();

    authTimers.set(ws, authTimer);
  }

  function startHeartbeat(ws: WebSocket, checkPing: () => boolean | 'skip') {
    clearTimer(heartbeatTimers, ws, clearInterval);

    const timer = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        clearTimer(heartbeatTimers, ws, clearInterval);

        return;
      }

      const status = checkPing();

      if (status === false) {
        clearTimer(heartbeatTimers, ws, clearInterval);

        return;
      }

      if (status === 'skip') {
        return;
      }

      sendBridgeWireFrame(ws, { type: 'ping', ts: Date.now() });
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

    sendBridgeWireFrame(ws, { type: 'auth_error', code, message });

    ws.close(closeCode, message);
  }

  function failPair(
    ws: WebSocket,
    code: 'PAIRING_LOCKED' | 'PROTOCOL_MISMATCH',
    closeCode: number,
    message: string,
  ) {
    clearTimer(authTimers, ws, clearTimeout);

    sendBridgeWireFrame(ws, { type: 'pair_error', code, message });

    ws.close(closeCode, message);
  }

  function failConfigUnavailable(ws: WebSocket) {
    clearTimer(authTimers, ws, clearTimeout);

    ws.close(1011, HUB_MESSAGES.configUnavailable);
  }

  function clearAll() {
    for (const timer of authTimers.values()) clearTimeout(timer);

    authTimers.clear();

    for (const timer of heartbeatTimers.values()) clearInterval(timer);

    heartbeatTimers.clear();
  }

  return {
    clearSocketTimers,
    clearAuthTimer,
    clearHeartbeatTimer,
    startAuthTimeout,
    startHeartbeat,
    failAuth,
    failPair,
    failConfigUnavailable,
    clearAll,
  };
}

export function createPendingTracker(defaultTimeoutMs: number) {
  const pending = new Map<string, PendingRequest>();

  function settle(wireRequestId: string, result: RelayResult) {
    const entry = pending.get(wireRequestId);

    if (entry === undefined) {
      return;
    }

    pending.delete(wireRequestId);

    clearTimeout(entry.timer);

    entry.resolve(result);
  }

  function settleIfOwner(wireRequestId: string, ws: WebSocket, result: RelayResult) {
    const entry = pending.get(wireRequestId);

    if (entry !== undefined && entry.targetExtension === ws) {
      settle(wireRequestId, result);
    }
  }

  function failForExtension(targetExtension: WebSocket | null, message: string) {
    const errorResult: RelayResult = {
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED', message },
    };

    for (const [id, entry] of pending) {
      if (targetExtension === null || entry.targetExtension === targetExtension) {
        settle(id, errorResult);
      }
    }
  }

  function clearForClient(clientSocket: WebSocket) {
    for (const [id, entry] of pending) {
      if (entry.clientSocket === clientSocket) {
        clearTimeout(entry.timer);

        pending.delete(id);
      }
    }
  }

  function dispatch(
    targetExtension: WebSocket,
    method: 'tools/list' | 'tools/call',
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    resolve: (result: RelayResult) => void,
    clientSocket?: WebSocket,
  ) {
    const effectiveTimeoutMs =
      Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : defaultTimeoutMs;

    const wireRequestId = crypto.randomUUID();

    const timer = setTimeout(() => {
      settle(wireRequestId, {
        ok: false,
        error: { code: 'TIMEOUT', message: `JSON-RPC ${method} timed out.` },
      });
    }, effectiveTimeoutMs);

    timer.unref();

    pending.set(wireRequestId, { targetExtension, clientSocket, timer, resolve });

    const sent = sendBridgeWireFrame(targetExtension, {
      jsonrpc: '2.0',
      id: wireRequestId,
      method,
      ...(params === undefined ? {} : { params }),
    });

    if (!sent) {
      settle(wireRequestId, {
        ok: false,
        error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Extension socket is unavailable.' },
      });
    }
  }

  return { settleIfOwner, failForExtension, clearForClient, dispatch };
}

export function attachUpgradeHandler(
  server: http.Server,
  wss: WebSocketServer,
  onConnection: (ws: WebSocket, role: 'extension' | 'client', origin: string | undefined) => void,
) {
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

    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, role, origin));
  });
}

export async function listenOnLoopback(server: http.Server, port: number) {
  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      server.off('listening', onListening);

      reject(error);
    };

    const onListening = () => {
      server.off('error', onError);

      resolve();
    };

    server.once('error', onError).once('listening', onListening).listen(port, '127.0.0.1');
  });

  return (server.address() as AddressInfo).port;
}

export function closeServerWithSockets(
  server: http.Server,
  wss: WebSocketServer,
  allSockets: Set<WebSocket>,
  closeGraceMs: number,
) {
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
  }, closeGraceMs);

  forceTimer.unref();

  return new Promise<void>((resolve) => {
    wss.close(() => {
      server.close(() => {
        clearTimeout(forceTimer);

        resolve();
      });
    });
  });
}
