import WebSocket from 'ws';
import { parseBridgeWireFrame, sendBridgeWireFrame } from './auth.ts';
import { runConfigStoreOp } from './config-guard.ts';
import type { BridgeConfigStore } from './config.ts';
import {
  closeSocketGracefully,
  handleRelayFrame,
  isAddrInUse,
  randomDelayMs,
  sendRelayJsonRpc,
} from './election-helpers.ts';
import { HUB_MESSAGES } from './hub-helpers.ts';
import { parseToolsListResult, TOOLS_LIST_TIMEOUT_MS } from './hub-tools.ts';
import { createBridgeHub, type BridgeHub, type RelayResult } from './hub.ts';
import { loadBootstrapTools } from './tools-cache.ts';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type McpToolDescriptor,
} from './wire.ts';

const DEFAULT_FAILOVER_DELAY_RANGE_MS: [number, number] = [100, 400];
const DEFAULT_RPC_TIMEOUT_MS = 30_000;
const CLOSE_GRACE_MS = 250;

export type BridgeTransportRole =
  | 'hub'
  | 'relay'
  | 'auth_mismatch'
  | 'protocol_mismatch'
  | 'stopped';

export interface BridgeTransportOptions {
  configStore: BridgeConfigStore;
  port?: number;
  homeDir?: string;
  authTimeoutMs?: number;
  heartbeatMs?: number;
  failoverDelayRangeMs?: [number, number];
}

export interface BridgeTransport {
  start: () => Promise<void>;
  getRole: () => BridgeTransportRole;
  listTools: (timeoutMs?: number) => Promise<McpToolDescriptor[]>;
  callTool: (name: string, args: unknown, timeoutMs?: number) => Promise<RelayResult>;
  onToolsListChanged: (listener: () => void) => () => void;
  close: () => Promise<void>;
}

interface PendingRelayCall {
  timer: ReturnType<typeof setTimeout>;
  resolve: (result: RelayResult) => void;
}

export function createBridgeTransport(options: BridgeTransportOptions) {
  const port = options.port ?? options.configStore.port;
  const failoverRange = options.failoverDelayRangeMs ?? DEFAULT_FAILOVER_DELAY_RANGE_MS;
  const pendingRelay = new Map<string, PendingRelayCall>();
  const toolsListChangedListeners = new Set<() => void>();

  let role: BridgeTransportRole = 'stopped';
  let hub: BridgeHub | null = null;
  let unsubscribeHubTools: (() => void) | null = null;
  let relaySocket: WebSocket | null = null;
  let failoverTimer: ReturnType<typeof setTimeout> | null = null;
  let startPromise: Promise<void> | null = null;
  let pendingStartSettle: (() => void) | null = null;
  let authFailureMessage: string | null = null;
  let retriedStaleToken = false;
  let disposed = false;

  function notifyToolsListChanged() {
    for (const listener of toolsListChangedListeners) {
      try {
        listener();
      } catch {
        process.stderr.write('[inquest-mcp] Warning: tools list change listener failed.\n');
      }
    }
  }

  function flushStartSettle() {
    const settle = pendingStartSettle;
    pendingStartSettle = null;
    settle?.();
  }

  function isLatched() {
    return role === 'auth_mismatch' || role === 'protocol_mismatch';
  }

  function clearFailoverTimer() {
    if (failoverTimer !== null) {
      clearTimeout(failoverTimer);
      failoverTimer = null;
    }

    flushStartSettle();
  }

  function settlePendingRelay(requestId: string, result: RelayResult) {
    const entry = pendingRelay.get(requestId);
    if (entry === undefined) {
      return;
    }

    pendingRelay.delete(requestId);
    clearTimeout(entry.timer);
    entry.resolve(result);
  }

  function failAllPendingRelay(result: RelayResult) {
    for (const id of pendingRelay.keys()) {
      settlePendingRelay(id, result);
    }
  }

  function latchAuthFailure(nextRole: 'auth_mismatch' | 'protocol_mismatch', message: string) {
    role = nextRole;
    authFailureMessage = message;
    clearFailoverTimer();

    const code = nextRole === 'protocol_mismatch' ? 'PROTOCOL_MISMATCH' : 'AUTH_FAILED';
    failAllPendingRelay({ ok: false, error: { code, message } });
  }

  function scheduleFailover(onSettled?: () => void) {
    if (disposed || isLatched() || failoverTimer !== null) {
      onSettled?.();

      return;
    }

    failoverTimer = setTimeout(() => {
      failoverTimer = null;

      void attemptElection(onSettled, undefined);
    }, randomDelayMs(failoverRange));

    failoverTimer.unref();
  }

  function checkRotatedToken(attemptToken: string) {
    if (retriedStaleToken) {
      return 'mismatch' as const;
    }

    const current = runConfigStoreOp('relay-reload', () => options.configStore.load());

    if (current === null) {
      return 'unavailable' as const;
    }

    if (current.token === attemptToken) {
      return 'mismatch' as const;
    }

    retriedStaleToken = true;

    return 'retry' as const;
  }

  function connectRelay(onSettled?: () => void, onFatal?: (error: unknown) => void) {
    if (disposed || isLatched()) {
      onSettled?.();

      return;
    }

    const loaded = runConfigStoreOp('relay-connect', () => options.configStore.load());

    if (loaded === null) {
      scheduleFailover(onSettled);

      return;
    }

    const attemptToken = loaded.token;
    let retryingForRotatedToken = false;
    let settled = false;

    const finish = () => {
      if (!settled) {
        settled = true;

        onSettled?.();
      }
    };

    let ws: WebSocket;

    try {
      ws = new WebSocket(`ws://127.0.0.1:${port}/client`);
    } catch (error: unknown) {
      if (onFatal !== undefined) {
        onFatal(error);
      } else {
        scheduleFailover(onSettled);
      }

      return;
    }

    relaySocket = ws;

    let authenticated = false;

    ws.on('open', () => {
      if (disposed || relaySocket !== ws || isLatched()) {
        ws.close();

        return;
      }

      sendBridgeWireFrame(ws, {
        type: 'auth',
        protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
        token: attemptToken,
        role: 'client',
      });
    });

    ws.on('message', (raw, isBinary) => {
      if (isBinary || relaySocket !== ws) {
        return;
      }

      const frame = parseBridgeWireFrame(raw);

      if (frame === null) {
        return;
      }

      handleRelayFrame(frame, {
        ws,
        attemptToken,
        isAuthenticated: () => authenticated,
        onAuthenticated: () => {
          authenticated = true;

          retriedStaleToken = false;

          role = 'relay';

          finish();
        },
        onToolsListChanged: notifyToolsListChanged,
        settlePendingRelay,
        checkRotatedToken,
        onRetryingForRotatedToken: () => {
          retryingForRotatedToken = true;
        },
        latchAuthFailure,
        finish,
      });
    });

    ws.on('error', () => {
      ws.terminate();
    });

    ws.on('close', (code) => {
      if (relaySocket === ws) {
        relaySocket = null;
      }

      if (code === MCP_WS_CLOSE_PROTOCOL_MISMATCH && !isLatched()) {
        latchAuthFailure('protocol_mismatch', HUB_MESSAGES.protocolMismatch);
      } else if (code === MCP_WS_CLOSE_AUTH_FAILED && !isLatched()) {
        if (retryingForRotatedToken || checkRotatedToken(attemptToken) !== 'mismatch') {
          retryingForRotatedToken = true;

          failAllPendingRelay({
            ok: false,
            error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Bridge hub disconnected.' },
          });
        } else {
          latchAuthFailure('auth_mismatch', 'Authentication failed.');
        }
      } else {
        failAllPendingRelay({
          ok: false,
          error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Bridge hub disconnected.' },
        });
      }

      if (disposed || isLatched()) {
        finish();

        return;
      }

      if (role === 'relay') {
        role = 'stopped';
      }

      scheduleFailover(settled ? undefined : finish);
    });
  }

  async function attemptElection(onSettled?: () => void, onFatal?: (error: unknown) => void) {
    if (disposed || isLatched()) {
      onSettled?.();

      return;
    }

    try {
      const createdHub = await createBridgeHub({
        configStore: options.configStore,
        port,
        ...(options.homeDir === undefined ? {} : { homeDir: options.homeDir }),
        ...(options.authTimeoutMs === undefined ? {} : { authTimeoutMs: options.authTimeoutMs }),
        ...(options.heartbeatMs === undefined ? {} : { heartbeatMs: options.heartbeatMs }),
      });

      if (disposed || isLatched()) {
        await createdHub.close();

        onSettled?.();

        return;
      }

      hub = createdHub;
      unsubscribeHubTools = createdHub.onToolsListChanged(notifyToolsListChanged);
      role = 'hub';
      onSettled?.();
    } catch (error: unknown) {
      if (isAddrInUse(error)) {
        connectRelay(onSettled, onFatal);

        return;
      }

      if (onFatal !== undefined) {
        onFatal(error);

        return;
      }

      process.stderr.write('[inquest-mcp] Bridge failover bind failed; retrying.\n');

      scheduleFailover(onSettled);
    }
  }

  function start() {
    if (startPromise !== null) {
      return startPromise;
    }

    startPromise = new Promise<void>((resolve, reject) => {
      pendingStartSettle = resolve;

      const onFatal = (error: unknown) => {
        pendingStartSettle = null;

        reject(error);
      };

      void attemptElection(flushStartSettle, onFatal);
    });

    return startPromise;
  }

  async function listTools(timeoutMs = TOOLS_LIST_TIMEOUT_MS): Promise<McpToolDescriptor[]> {
    if (role === 'hub' && hub !== null) {
      return hub.listTools(timeoutMs);
    }

    const ws = relaySocket;

    if (role !== 'relay' || ws === null || ws.readyState !== WebSocket.OPEN) {
      return loadBootstrapTools();
    }

    const outcome = await sendRelayJsonRpc(
      ws,
      pendingRelay,
      'tools/list',
      undefined,
      timeoutMs,
      TOOLS_LIST_TIMEOUT_MS,
      settlePendingRelay,
    );

    if (!outcome.ok) {
      return loadBootstrapTools();
    }

    return parseToolsListResult(outcome.result) ?? loadBootstrapTools();
  }

  function callTool(name: string, args: unknown, timeoutMs = DEFAULT_RPC_TIMEOUT_MS) {
    if (role === 'auth_mismatch') {
      return Promise.resolve({
        ok: false as const,
        error: {
          code: 'AUTH_FAILED' as const,
          message: authFailureMessage ?? 'MCP bridge authentication failed.',
        },
      });
    }

    if (role === 'protocol_mismatch') {
      return Promise.resolve({
        ok: false as const,
        error: {
          code: 'PROTOCOL_MISMATCH' as const,
          message: authFailureMessage ?? HUB_MESSAGES.protocolMismatch,
        },
      });
    }

    if (role === 'hub' && hub !== null) {
      return hub.callTool(name, args, timeoutMs);
    }

    const ws = relaySocket;

    if (role !== 'relay' || ws === null || ws.readyState !== WebSocket.OPEN) {
      return Promise.resolve({
        ok: false as const,
        error: {
          code: 'EXTENSION_NOT_CONNECTED' as const,
          message: 'Bridge transport is not connected.',
        },
      });
    }

    return sendRelayJsonRpc(
      ws,
      pendingRelay,
      'tools/call',
      { name, ...(args === undefined ? {} : { arguments: args }) },
      timeoutMs,
      DEFAULT_RPC_TIMEOUT_MS,
      settlePendingRelay,
    );
  }

  function onToolsListChanged(listener: () => void) {
    toolsListChangedListeners.add(listener);

    return () => {
      toolsListChangedListeners.delete(listener);
    };
  }

  async function close() {
    disposed = true;
    clearFailoverTimer();
    failAllPendingRelay({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Bridge transport closed.' },
    });
    unsubscribeHubTools?.();
    unsubscribeHubTools = null;

    const activeRelay = relaySocket;
    relaySocket = null;
    if (activeRelay !== null && activeRelay.readyState !== WebSocket.CLOSED) {
      await closeSocketGracefully(activeRelay, CLOSE_GRACE_MS);
    }

    const activeHub = hub;
    hub = null;
    if (activeHub !== null) {
      await activeHub.close();
    }

    role = 'stopped';
  }

  return {
    start,
    getRole: () => role,
    listTools,
    callTool,
    onToolsListChanged,
    close,
  } satisfies BridgeTransport;
}
