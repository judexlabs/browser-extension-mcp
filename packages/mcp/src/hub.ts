import crypto from 'node:crypto';
import http from 'node:http';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  type McpRpcError,
  type McpRpcMethod,
} from '@judexlabs/browser-extension-protocol';
import WebSocket, { WebSocketServer } from 'ws';
import { parseMcpWireFrame, sendMcpWireFrame, verifyTokenTimingSafe } from './auth.ts';
import { runConfigStoreOp } from './config-guard.ts';
import type { BridgeConfigStore } from './config.ts';
import { createHandshakeHandler } from './hub-handshake.ts';
import {
  attachUpgradeHandler,
  closeServerWithSockets,
  createPendingTracker,
  createSocketControls,
  HUB_MESSAGES,
  listenOnLoopback,
} from './hub-helpers.ts';

const DEFAULT_AUTH_TIMEOUT_MS = 5_000;
const DEFAULT_HEARTBEAT_MS = 20_000;
const DEFAULT_RPC_TIMEOUT_MS = 30_000;
const MAX_PAYLOAD_BYTES = 32 * 1024 * 1024;
const CLOSE_GRACE_MS = 250;

export type BridgeRpcResult = { ok: true; data: unknown } | { ok: false; error: McpRpcError };

export interface BridgeHubOptions {
  configStore: BridgeConfigStore;
  port?: number;
  authTimeoutMs?: number;
  heartbeatMs?: number;
}

export interface BridgeHub {
  readonly port: number;
  readonly hubId: string;
  isExtensionConnected: () => boolean;
  getExtensionCapabilities: () => readonly string[];
  invokeExtension: (
    method: McpRpcMethod,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ) => Promise<BridgeRpcResult>;
  close: () => Promise<void>;
}

interface ExtensionAuthState {
  origin: string;
  token: string;
}

export async function createBridgeHub(options: BridgeHubOptions) {
  const authTimeoutMs = options.authTimeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS;
  const heartbeatMs = options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS;
  const listenPort = options.port ?? options.configStore.port;
  const hubId = crypto.randomUUID();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });
  const allSockets = new Set<WebSocket>();
  const socketControls = createSocketControls(authTimeoutMs, heartbeatMs);
  const { failAuth, failPair, failConfigUnavailable } = socketControls;
  const pendingTracker = createPendingTracker(DEFAULT_RPC_TIMEOUT_MS);

  let extensionSocket: WebSocket | null = null;
  let extensionAuth: ExtensionAuthState | null = null;
  let extensionCapabilities: readonly string[] = [];
  let closed = false;
  let closePromise: Promise<void> | null = null;

  const server = http.createServer((_req, res) => {
    res.writeHead(404);

    res.end();
  });

  const isExtensionConnected = () =>
    extensionSocket !== null && extensionSocket.readyState === WebSocket.OPEN;

  const getExtensionCapabilities = () => [...extensionCapabilities];

  function clearExtensionState() {
    extensionSocket = null;

    extensionAuth = null;

    extensionCapabilities = [];
  }

  function revokeActiveExtension() {
    const staleSocket = extensionSocket;

    clearExtensionState();

    if (staleSocket === null) {
      return;
    }

    socketControls.clearHeartbeatTimer(staleSocket);

    pendingTracker.failForExtension(staleSocket, HUB_MESSAGES.pairingReset);

    sendMcpWireFrame(staleSocket, {
      type: 'auth_error',
      code: 'AUTH_FAILED',
      message: HUB_MESSAGES.pairingReset,
    });

    staleSocket.close(MCP_WS_CLOSE_AUTH_FAILED, HUB_MESSAGES.pairingReset);
  }

  function checkActiveExtensionAuth() {
    if (extensionSocket === null) {
      return 'revoked' as const;
    }

    const current = runConfigStoreOp('load', () => options.configStore.load());

    if (current === null) {
      return 'unavailable' as const;
    }

    if (
      extensionAuth === null ||
      !verifyTokenTimingSafe(current.token, extensionAuth.token) ||
      current.pairedExtensionOrigin !== extensionAuth.origin
    ) {
      revokeActiveExtension();

      return 'revoked' as const;
    }

    return 'authorized' as const;
  }

  function startHeartbeat(ws: WebSocket, role: 'extension' | 'client') {
    socketControls.startHeartbeat(ws, () => {
      if (closed) {
        return false;
      }

      if (role !== 'extension' || ws !== extensionSocket) {
        return true;
      }

      const authStatus = checkActiveExtensionAuth();

      return authStatus === 'unavailable' ? 'skip' : authStatus === 'authorized';
    });
  }

  function dispatchToExtension(
    method: McpRpcMethod,
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    resolve: (result: BridgeRpcResult) => void,
    clientSocket?: WebSocket,
  ) {
    if (closed || extensionSocket === null || extensionSocket.readyState !== WebSocket.OPEN) {
      resolve({
        ok: false,
        error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Extension is not connected.' },
      });

      return;
    }

    const authStatus = checkActiveExtensionAuth();

    if (authStatus !== 'authorized') {
      resolve({
        ok: false,
        error:
          authStatus === 'unavailable'
            ? {
                code: 'EXECUTION_FAILED',
                message: 'Bridge configuration is temporarily unavailable.',
              }
            : { code: 'EXTENSION_NOT_CONNECTED', message: 'Extension is not connected.' },
      });

      return;
    }

    pendingTracker.dispatch(extensionSocket, method, params, timeoutMs, resolve, clientSocket);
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

  function promoteExtensionSocket(
    ws: WebSocket,
    nextAuth: ExtensionAuthState,
    capabilities?: readonly string[],
  ) {
    const previous = extensionSocket;

    extensionSocket = ws;

    extensionAuth = nextAuth;

    extensionCapabilities = capabilities === undefined ? [] : [...capabilities];

    if (previous !== null && previous !== ws) {
      socketControls.clearHeartbeatTimer(previous);

      pendingTracker.failForExtension(previous, 'Extension replaced by newer connection.');

      previous.close(1000, 'Replaced by new extension connection');
    }
  }

  function completeAuth(
    ws: WebSocket,
    role: 'extension' | 'client',
    nextExtensionAuth?: ExtensionAuthState,
    capabilities?: readonly string[],
  ) {
    socketControls.clearAuthTimer(ws);

    if (role === 'extension' && nextExtensionAuth !== undefined) {
      promoteExtensionSocket(ws, nextExtensionAuth, capabilities);
    }

    startHeartbeat(ws, role);

    sendMcpWireFrame(ws, {
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId,
      extensionConnected: isExtensionConnected(),
      capabilities: [...extensionCapabilities],
    });
  }

  const handleUnauthenticated = createHandshakeHandler({
    configStore: options.configStore,
    hubId,
    hasActiveExtension: () => extensionSocket !== null,
    isExtensionConnected,
    revokeActiveExtension,
    clearAuthTimer: socketControls.clearAuthTimer,
    promoteExtensionSocket,
    startHeartbeat,
    completeAuth,
    failAuth,
    failPair,
    failConfigUnavailable,
  });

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

    if (role === 'extension' && frame.type === 'unpair') {
      if (ws !== extensionSocket) {
        return;
      }

      const authStatus = checkActiveExtensionAuth();

      if (authStatus === 'revoked') {
        return;
      }

      if (
        authStatus === 'unavailable' ||
        runConfigStoreOp('unpair', () => options.configStore.unpairAndRotate()) === null
      ) {
        failConfigUnavailable(ws);

        return;
      }

      clearExtensionState();

      socketControls.clearHeartbeatTimer(ws);

      pendingTracker.failForExtension(ws, 'Extension unpaired.');

      sendMcpWireFrame(ws, { type: 'unpair_ok' });

      ws.close(1000, 'Unpaired');

      return;
    }

    if (role === 'client' && (frame.type === 'pair' || frame.type === 'unpair')) {
      failAuth(ws, 'AUTH_FAILED', MCP_WS_CLOSE_AUTH_FAILED, HUB_MESSAGES.clientPairingForbidden);

      return;
    }

    if (role === 'extension' && frame.type === 'response') {
      if (ws === extensionSocket) {
        pendingTracker.settleIfOwner(
          frame.requestId,
          ws,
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

  function handleConnection(
    ws: WebSocket,
    role: 'extension' | 'client',
    origin: string | undefined,
  ) {
    allSockets.add(ws);

    let authenticated = false;

    socketControls.startAuthTimeout(ws, () => authenticated);

    ws.on('error', () => ws.terminate());

    ws.on('close', () => {
      socketControls.clearSocketTimers(ws);

      allSockets.delete(ws);

      if (role === 'client') {
        pendingTracker.clearForClient(ws);
      } else if (extensionSocket === ws) {
        clearExtensionState();

        pendingTracker.failForExtension(ws, 'Extension disconnected.');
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
        authenticated = handleUnauthenticated(ws, role, origin, frame);

        return;
      }

      handleAuthenticated(ws, role, frame);
    });
  }

  attachUpgradeHandler(server, wss, handleConnection);

  const boundPort = await listenOnLoopback(server, listenPort);

  function close() {
    if (closePromise !== null) {
      return closePromise;
    }

    closed = true;

    clearExtensionState();

    pendingTracker.failForExtension(null, 'Bridge hub closed.');

    socketControls.clearAll();

    closePromise = closeServerWithSockets(server, wss, allSockets, CLOSE_GRACE_MS);

    return closePromise;
  }

  return {
    port: boundPort,
    hubId,
    isExtensionConnected,
    getExtensionCapabilities,
    invokeExtension,
    close,
  } satisfies BridgeHub;
}
