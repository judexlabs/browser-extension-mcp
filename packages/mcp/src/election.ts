import crypto from 'node:crypto';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_CAPABILITIES,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
  type McpRpcMethod,
} from '@judexlabs/browser-extension-protocol';
import WebSocket from 'ws';
import { parseMcpWireFrame, sendMcpWireFrame } from './auth.ts';
import { runConfigStoreOp } from './config-guard.ts';
import type { BridgeConfigStore } from './config.ts';
import { closeSocketGracefully, isAddrInUse, randomDelayMs } from './election-helpers.ts';
import { createBridgeHub, type BridgeHub, type BridgeRpcResult } from './hub.ts';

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
  authTimeoutMs?: number;
  heartbeatMs?: number;
  failoverDelayRangeMs?: [number, number];
}

export interface BridgeTransport {
  start: () => Promise<void>;
  getRole: () => BridgeTransportRole;
  invoke: (
    method: McpRpcMethod,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ) => Promise<BridgeRpcResult>;
  close: () => Promise<void>;
}

interface PendingRelayCall {
  timer: ReturnType<typeof setTimeout>;
  resolve: (result: BridgeRpcResult) => void;
}

export function createBridgeTransport(options: BridgeTransportOptions) {
  const port = options.port ?? options.configStore.port;
  const failoverRange = options.failoverDelayRangeMs ?? DEFAULT_FAILOVER_DELAY_RANGE_MS;
  const pendingRelay = new Map<string, PendingRelayCall>();

  let role: BridgeTransportRole = 'stopped';
  let hub: BridgeHub | null = null;
  let relaySocket: WebSocket | null = null;
  let failoverTimer: ReturnType<typeof setTimeout> | null = null;
  let startPromise: Promise<void> | null = null;
  let pendingStartSettle: (() => void) | null = null;
  let retriedStaleToken = false;
  let disposed = false;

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

  function settlePendingRelay(requestId: string, result: BridgeRpcResult) {
    const entry = pendingRelay.get(requestId);

    if (entry === undefined) {
      return;
    }

    pendingRelay.delete(requestId);

    clearTimeout(entry.timer);

    entry.resolve(result);
  }

  function failAllPendingRelay(result: BridgeRpcResult) {
    const ids = [...pendingRelay.keys()];

    for (const id of ids) {
      settlePendingRelay(id, result);
    }
  }

  function latchAuthFailure(nextRole: 'auth_mismatch' | 'protocol_mismatch', message: string) {
    role = nextRole;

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

      sendMcpWireFrame(ws, {
        type: 'auth',
        protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
        token: attemptToken,
        role: 'client',
        capabilities: [...MCP_CAPABILITIES],
      });
    });

    ws.on('message', (raw, isBinary) => {
      if (isBinary || relaySocket !== ws) {
        return;
      }

      const frame = parseMcpWireFrame(raw);

      if (frame === null) {
        return;
      }

      if (frame.type === 'auth_ok') {
        authenticated = true;

        retriedStaleToken = false;

        role = 'relay';

        finish();

        return;
      }

      if (frame.type === 'auth_error') {
        if (frame.code === 'AUTH_FAILED' && checkRotatedToken(attemptToken) !== 'mismatch') {
          retryingForRotatedToken = true;

          ws.close();

          return;
        }

        latchAuthFailure(
          frame.code === 'PROTOCOL_MISMATCH' ? 'protocol_mismatch' : 'auth_mismatch',
          frame.message,
        );

        ws.close();

        finish();

        return;
      }

      if (!authenticated) {
        return;
      }

      if (frame.type === 'ping') {
        sendMcpWireFrame(ws, { type: 'pong', ts: frame.ts });

        return;
      }

      if (frame.type === 'response') {
        settlePendingRelay(
          frame.requestId,
          frame.ok ? { ok: true, data: frame.data } : { ok: false, error: frame.error },
        );
      }
    });

    ws.on('error', () => {
      ws.terminate();
    });

    ws.on('close', (code) => {
      if (relaySocket === ws) {
        relaySocket = null;
      }

      if (code === MCP_WS_CLOSE_PROTOCOL_MISMATCH && !isLatched()) {
        latchAuthFailure('protocol_mismatch', 'Protocol version mismatch.');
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
        ...(options.authTimeoutMs === undefined ? {} : { authTimeoutMs: options.authTimeoutMs }),
        ...(options.heartbeatMs === undefined ? {} : { heartbeatMs: options.heartbeatMs }),
      });

      if (disposed || isLatched()) {
        await createdHub.close();

        onSettled?.();

        return;
      }

      hub = createdHub;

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

      process.stderr.write('[judex-mcp] Bridge failover bind failed; retrying.\n');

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

  function invoke(
    method: McpRpcMethod,
    params?: Record<string, unknown>,
    timeoutMs = DEFAULT_RPC_TIMEOUT_MS,
  ) {
    if (role === 'auth_mismatch') {
      return Promise.resolve({
        ok: false as const,
        error: { code: 'AUTH_FAILED' as const, message: 'MCP bridge authentication failed.' },
      });
    }

    if (role === 'protocol_mismatch') {
      return Promise.resolve({
        ok: false as const,
        error: {
          code: 'PROTOCOL_MISMATCH' as const,
          message: 'MCP bridge protocol version mismatch.',
        },
      });
    }

    if (role === 'hub' && hub !== null) {
      return hub.invokeExtension(method, params, timeoutMs);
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

    const requestId = crypto.randomUUID();

    const effectiveTimeoutMs =
      Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_RPC_TIMEOUT_MS;

    return new Promise<BridgeRpcResult>((resolve) => {
      const timer = setTimeout(() => {
        settlePendingRelay(requestId, {
          ok: false,
          error: { code: 'TIMEOUT', message: `RPC ${method} timed out.` },
        });
      }, effectiveTimeoutMs);

      timer.unref();

      pendingRelay.set(requestId, { timer, resolve });

      const sent = sendMcpWireFrame(ws, {
        type: 'request',
        requestId,
        method,
        ...(params === undefined ? {} : { params }),
        timeoutMs: effectiveTimeoutMs,
      });

      if (!sent) {
        settlePendingRelay(requestId, {
          ok: false,
          error: {
            code: 'EXTENSION_NOT_CONNECTED',
            message: 'Bridge relay socket is unavailable.',
          },
        });
      }
    });
  }

  async function close() {
    disposed = true;

    clearFailoverTimer();

    failAllPendingRelay({
      ok: false,
      error: { code: 'EXTENSION_NOT_CONNECTED', message: 'Bridge transport closed.' },
    });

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
    invoke,
    close,
  } satisfies BridgeTransport;
}
