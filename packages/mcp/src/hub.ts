import crypto from 'node:crypto';
import http from 'node:http';
import WebSocket, { WebSocketServer } from 'ws';
import { parseBridgeWireFrame, sendBridgeWireFrame, verifyTokenTimingSafe } from './auth.ts';
import { runConfigStoreOp } from './config-guard.ts';
import type { BridgeConfigStore } from './config.ts';
import { createAuthenticatedHandler } from './hub-dispatch.ts';
import { createHandshakeHandler } from './hub-handshake.ts';
import {
  attachUpgradeHandler,
  closeServerWithSockets,
  createPendingTracker,
  createSocketControls,
  HUB_MESSAGES,
  listenOnLoopback,
} from './hub-helpers.ts';
import {
  createHubToolsState,
  fromJsonRpcError,
  parseToolsListResult,
  toJsonRpcError,
  TOOLS_LIST_TIMEOUT_MS,
} from './hub-tools.ts';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  type JsonRpcId,
  type McpToolDescriptor,
  type RelayErrorCode,
} from './wire.ts';

const DEFAULT_AUTH_TIMEOUT_MS = 5_000;
const DEFAULT_HEARTBEAT_MS = 20_000;
const DEFAULT_RPC_TIMEOUT_MS = 30_000;
const MAX_PAYLOAD_BYTES = 32 * 1024 * 1024;
const CLOSE_GRACE_MS = 250;

export type RelayResult =
  | { ok: true; result: unknown }
  | { ok: false; error: { code: RelayErrorCode; message: string } };

export interface BridgeHubOptions {
  configStore: BridgeConfigStore;
  port?: number;
  homeDir?: string;
  authTimeoutMs?: number;
  heartbeatMs?: number;
}

export interface BridgeHub {
  readonly port: number;
  readonly hubId: string;
  isExtensionConnected: () => boolean;
  onToolsListChanged: (listener: () => void) => () => void;
  listTools: (timeoutMs?: number) => Promise<McpToolDescriptor[]>;
  callTool: (name: string, args: unknown, timeoutMs?: number) => Promise<RelayResult>;
  close: () => Promise<void>;
}

interface ExtensionAuthState {
  origin: string;
  token: string;
  clientVersion?: string;
}

export async function createBridgeHub(options: BridgeHubOptions) {
  const authTimeoutMs = options.authTimeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS;
  const heartbeatMs = options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS;
  const listenPort = options.port ?? options.configStore.port;
  const cacheHomeDir = options.homeDir ?? options.configStore.homeDir;
  const persistCache =
    cacheHomeDir !== undefined || !options.configStore.configPath.startsWith('memory://');
  const hubId = crypto.randomUUID();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_PAYLOAD_BYTES });
  const allSockets = new Set<WebSocket>();
  const authenticatedClients = new Set<WebSocket>();
  const socketControls = createSocketControls(authTimeoutMs, heartbeatMs);
  const { failAuth, failPair, failConfigUnavailable } = socketControls;
  const pendingTracker = createPendingTracker(DEFAULT_RPC_TIMEOUT_MS);

  let extensionSocket: WebSocket | null = null;
  let extensionAuth: ExtensionAuthState | null = null;
  let closed = false;
  let closePromise: Promise<void> | null = null;

  function broadcastToolsListChanged() {
    for (const clientWs of authenticatedClients) {
      sendBridgeWireFrame(clientWs, {
        jsonrpc: '2.0',
        method: 'notifications/tools/list_changed',
      });
    }
  }

  const toolsState = createHubToolsState({
    homeDir: cacheHomeDir,
    persistCache,
    onChanged: broadcastToolsListChanged,
  });

  const server = http.createServer((_req, res) => {
    res.writeHead(404);

    res.end();
  });

  const isExtensionConnected = () =>
    extensionSocket !== null && extensionSocket.readyState === WebSocket.OPEN;

  function clearExtensionState() {
    extensionSocket = null;

    extensionAuth = null;

    toolsState.invalidateSync();
  }

  function revokeActiveExtension() {
    const staleSocket = extensionSocket;

    clearExtensionState();

    if (staleSocket === null) {
      return;
    }

    socketControls.clearHeartbeatTimer(staleSocket);

    pendingTracker.failForExtension(staleSocket, HUB_MESSAGES.pairingReset);

    sendBridgeWireFrame(staleSocket, {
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
    method: 'tools/list' | 'tools/call',
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    resolve: (result: RelayResult) => void,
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

  function syncToolsFromExtension(targetWs: WebSocket, extensionVersion?: string) {
    if (closed || targetWs !== extensionSocket || targetWs.readyState !== WebSocket.OPEN) {
      return;
    }

    const generation = toolsState.beginSync();

    pendingTracker.dispatch(targetWs, 'tools/list', undefined, TOOLS_LIST_TIMEOUT_MS, (outcome) => {
      if (!outcome.ok || targetWs !== extensionSocket) {
        return;
      }

      toolsState.applySyncedResult(generation, outcome.result, extensionVersion);
    });
  }

  function listTools(timeoutMs = TOOLS_LIST_TIMEOUT_MS): Promise<McpToolDescriptor[]> {
    if (closed || extensionSocket === null || extensionSocket.readyState !== WebSocket.OPEN) {
      return Promise.resolve(toolsState.getSnapshot());
    }

    return new Promise<McpToolDescriptor[]>((resolve) => {
      dispatchToExtension('tools/list', undefined, timeoutMs, (outcome) => {
        if (!outcome.ok) {
          resolve(toolsState.getSnapshot());

          return;
        }

        resolve(parseToolsListResult(outcome.result) ?? toolsState.getSnapshot());
      });
    });
  }

  function callTool(name: string, args: unknown, timeoutMs = DEFAULT_RPC_TIMEOUT_MS) {
    const params: Record<string, unknown> = {
      name,
      ...(args === undefined ? {} : { arguments: args }),
    };

    return new Promise<RelayResult>((resolve) => {
      dispatchToExtension('tools/call', params, timeoutMs, resolve);
    });
  }

  function sendClientReply(ws: WebSocket, id: JsonRpcId, outcome: RelayResult) {
    sendBridgeWireFrame(
      ws,
      outcome.ok
        ? { jsonrpc: '2.0', id, result: outcome.result }
        : { jsonrpc: '2.0', id, error: toJsonRpcError(outcome.error) },
    );
  }

  function promoteExtensionSocket(ws: WebSocket, nextAuth: ExtensionAuthState) {
    const previous = extensionSocket;

    extensionSocket = ws;

    extensionAuth = nextAuth;

    toolsState.invalidateSync();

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

    sendBridgeWireFrame(ws, {
      type: 'auth_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      hubId,
      extensionConnected: isExtensionConnected(),
    });

    if (role === 'client') {
      authenticatedClients.add(ws);
    } else if (role === 'extension') {
      syncToolsFromExtension(ws, nextExtensionAuth?.clientVersion);
    }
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
    onExtensionReady: syncToolsFromExtension,
    completeAuth,
    failAuth,
    failPair,
    failConfigUnavailable,
  });

  const handleAuthenticated = createAuthenticatedHandler({
    configStore: options.configStore,
    getExtensionSocket: () => extensionSocket,
    getExtensionVersion: () => extensionAuth?.clientVersion,
    isExtensionConnected,
    checkActiveExtensionAuth,
    clearExtensionState,
    clearHeartbeatTimer: socketControls.clearHeartbeatTimer,
    failForExtension: pendingTracker.failForExtension,
    failConfigUnavailable,
    failAuth,
    settleIfOwner: pendingTracker.settleIfOwner,
    syncToolsFromExtension,
    getToolsSnapshot: toolsState.getSnapshot,
    dispatchToExtension,
    sendClientReply,
    fromJsonRpcError,
  });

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

      authenticatedClients.delete(ws);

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

      const frame = parseBridgeWireFrame(raw);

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

    authenticatedClients.clear();

    pendingTracker.failForExtension(null, 'Bridge hub closed.');

    socketControls.clearAll();

    closePromise = closeServerWithSockets(server, wss, allSockets, CLOSE_GRACE_MS);

    return closePromise;
  }

  return {
    port: boundPort,
    hubId,
    isExtensionConnected,
    onToolsListChanged: toolsState.addListener,
    listTools,
    callTool,
    close,
  } satisfies BridgeHub;
}
