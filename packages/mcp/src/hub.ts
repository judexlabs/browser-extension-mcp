import crypto from 'node:crypto';
import http from 'node:http';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PAIRING_LOCKED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type McpRpcError,
  type McpRpcMethod,
} from '@judexlabs/browser-extension-protocol';
import WebSocket, { WebSocketServer } from 'ws';
import { parseMcpWireFrame, sendMcpWireFrame, verifyTokenTimingSafe } from './auth.ts';
import type { BridgeConfigStore } from './config.ts';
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
  const pendingTracker = createPendingTracker(DEFAULT_RPC_TIMEOUT_MS);

  let extensionSocket: WebSocket | null = null;
  let extensionAuth: ExtensionAuthState | null = null;
  let closed = false;
  let closePromise: Promise<void> | null = null;

  const server = http.createServer((_req, res) => {
    res.writeHead(404);

    res.end();
  });

  const isExtensionConnected = () =>
    extensionSocket !== null && extensionSocket.readyState === WebSocket.OPEN;

  function revokeActiveExtension() {
    const staleSocket = extensionSocket;

    extensionSocket = null;

    extensionAuth = null;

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

  function ensureActiveExtensionStillAuthorized() {
    if (extensionSocket === null) {
      return false;
    }

    const current = options.configStore.load();

    if (
      extensionAuth === null ||
      !verifyTokenTimingSafe(current.token, extensionAuth.token) ||
      current.pairedExtensionOrigin !== extensionAuth.origin
    ) {
      revokeActiveExtension();

      return false;
    }

    return true;
  }

  function startHeartbeat(ws: WebSocket, role: 'extension' | 'client') {
    socketControls.startHeartbeat(
      ws,
      () =>
        !closed &&
        (role !== 'extension' || ws !== extensionSocket || ensureActiveExtensionStillAuthorized()),
    );
  }

  function dispatchToExtension(
    method: McpRpcMethod,
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    resolve: (result: BridgeRpcResult) => void,
    clientSocket?: WebSocket,
  ) {
    if (
      closed ||
      extensionSocket === null ||
      extensionSocket.readyState !== WebSocket.OPEN ||
      !ensureActiveExtensionStillAuthorized()
    ) {
      resolve({
        ok: false,
        error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Extension is not connected.' },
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

  function promoteExtensionSocket(ws: WebSocket, nextAuth: ExtensionAuthState) {
    const previous = extensionSocket;

    extensionSocket = ws;

    extensionAuth = nextAuth;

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
  ) {
    socketControls.clearAuthTimer(ws);

    if (role === 'extension' && nextExtensionAuth !== undefined) {
      promoteExtensionSocket(ws, nextExtensionAuth);
    }

    startHeartbeat(ws, role);

    sendMcpWireFrame(ws, {
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId,
      extensionConnected: isExtensionConnected(),
    });
  }

  function handlePairFrame(
    ws: WebSocket,
    role: 'extension' | 'client',
    origin: string | undefined,
    protocolVersion: unknown,
  ) {
    if (role !== 'extension' || origin === undefined) {
      socketControls.failAuth(
        ws,
        'AUTH_FAILED',
        MCP_WS_CLOSE_AUTH_FAILED,
        'Pairing is only permitted from an extension connection.',
      );

      return false;
    }

    if (protocolVersion !== MCP_BRIDGE_PROTOCOL_VERSION) {
      socketControls.failPair(
        ws,
        'PROTOCOL_MISMATCH',
        MCP_WS_CLOSE_PROTOCOL_MISMATCH,
        'Protocol version mismatch.',
      );

      return false;
    }

    const current = options.configStore.load();

    if (current.pairedExtensionOrigin !== null) {
      socketControls.failPair(
        ws,
        'PAIRING_LOCKED',
        MCP_WS_CLOSE_PAIRING_LOCKED,
        HUB_MESSAGES.pairingLocked,
      );

      return false;
    }

    if (extensionSocket !== null) {
      revokeActiveExtension();
    }

    const locked = options.configStore.lockPairing(origin);

    socketControls.clearAuthTimer(ws);

    promoteExtensionSocket(ws, { origin, token: locked.token });

    startHeartbeat(ws, 'extension');

    sendMcpWireFrame(ws, {
      type: 'pair_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: locked.token,
      hubId,
      extensionConnected: isExtensionConnected(),
    });

    return true;
  }

  function handleUnauthenticated(
    ws: WebSocket,
    role: 'extension' | 'client',
    origin: string | undefined,
    frame: ReturnType<typeof parseMcpWireFrame>,
  ) {
    if (frame !== null && frame.type === 'pair') {
      return handlePairFrame(ws, role, origin, frame.protocolVersion);
    }

    if (frame === null || frame.type !== 'auth') {
      socketControls.failAuth(
        ws,
        'AUTH_FAILED',
        MCP_WS_CLOSE_AUTH_FAILED,
        'Authentication required.',
      );

      return false;
    }

    if (frame.protocolVersion !== MCP_BRIDGE_PROTOCOL_VERSION) {
      socketControls.failAuth(
        ws,
        'PROTOCOL_MISMATCH',
        MCP_WS_CLOSE_PROTOCOL_MISMATCH,
        'Protocol version mismatch.',
      );

      return false;
    }

    const current = options.configStore.load();

    if (frame.role !== role || !verifyTokenTimingSafe(current.token, frame.token)) {
      socketControls.failAuth(
        ws,
        'AUTH_FAILED',
        MCP_WS_CLOSE_AUTH_FAILED,
        'Authentication failed.',
      );

      return false;
    }

    if (role === 'extension') {
      if (
        origin === undefined ||
        (current.pairedExtensionOrigin !== null && current.pairedExtensionOrigin !== origin)
      ) {
        socketControls.failAuth(
          ws,
          'AUTH_FAILED',
          MCP_WS_CLOSE_AUTH_FAILED,
          'Authentication failed.',
        );

        return false;
      }

      const token =
        current.pairedExtensionOrigin === null
          ? options.configStore.lockPairing(origin).token
          : current.token;

      completeAuth(ws, 'extension', { origin, token });

      return true;
    }

    completeAuth(ws, 'client');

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

    if (role === 'extension' && frame.type === 'unpair') {
      if (ws !== extensionSocket || !ensureActiveExtensionStillAuthorized()) {
        return;
      }

      options.configStore.unpairAndRotate();

      extensionSocket = null;

      extensionAuth = null;

      socketControls.clearHeartbeatTimer(ws);

      pendingTracker.failForExtension(ws, 'Extension unpaired.');

      sendMcpWireFrame(ws, { type: 'unpair_ok' });

      ws.close(1000, 'Unpaired');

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
        extensionSocket = null;

        extensionAuth = null;

        pendingTracker.failForExtension(ws, 'Extension disconnected.');
      }
    });

    ws.on('message', (raw, isBinary) => {
      if (isBinary) {
        if (!authenticated) {
          socketControls.failAuth(
            ws,
            'AUTH_FAILED',
            MCP_WS_CLOSE_AUTH_FAILED,
            'Binary auth frame rejected.',
          );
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

    extensionSocket = null;

    extensionAuth = null;

    pendingTracker.failForExtension(null, 'Bridge hub closed.');

    socketControls.clearAll();

    closePromise = closeServerWithSockets(server, wss, allSockets, CLOSE_GRACE_MS);

    return closePromise;
  }

  return {
    port: boundPort,
    hubId,
    isExtensionConnected,
    invokeExtension,
    close,
  } satisfies BridgeHub;
}
