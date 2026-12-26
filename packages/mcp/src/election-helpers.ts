import crypto from 'node:crypto';
import WebSocket from 'ws';
import { type parseBridgeWireFrame, sendBridgeWireFrame } from './auth.ts';
import { fromJsonRpcError } from './hub-tools.ts';
import type { RelayResult } from './hub.ts';

interface PendingRelayCall {
  timer: ReturnType<typeof setTimeout>;
  resolve: (result: RelayResult) => void;
}

interface RelayMessageContext {
  ws: WebSocket;
  attemptToken: string;
  isAuthenticated: () => boolean;
  onAuthenticated: () => void;
  onToolsListChanged: () => void;
  settlePendingRelay: (requestId: string, result: RelayResult) => void;
  checkRotatedToken: (attemptToken: string) => 'mismatch' | 'unavailable' | 'retry';
  onRetryingForRotatedToken: () => void;
  latchAuthFailure: (role: 'auth_mismatch' | 'protocol_mismatch', message: string) => void;
  finish: () => void;
}

export function randomDelayMs(range: [number, number]) {
  const [minMs, maxMs] = range;
  const low = Math.max(0, Math.min(minMs, maxMs));
  const high = Math.max(low, Math.max(minMs, maxMs));

  return low + Math.floor(Math.random() * (high - low + 1));
}

export function isAddrInUse(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as NodeJS.ErrnoException).code === 'EADDRINUSE'
  );
}

export function closeSocketGracefully(ws: WebSocket, closeGraceMs: number) {
  return new Promise<void>((resolve) => {
    const forceTimer = setTimeout(() => {
      ws.terminate();

      resolve();
    }, closeGraceMs);

    forceTimer.unref();

    ws.once('close', () => {
      clearTimeout(forceTimer);

      resolve();
    });

    ws.close(1000, 'Transport closing');
  });
}

export function sendRelayJsonRpc(
  ws: WebSocket,
  pendingRelay: Map<string, PendingRelayCall>,
  method: 'tools/list' | 'tools/call',
  params: Record<string, unknown> | undefined,
  timeoutMs: number,
  defaultTimeoutMs: number,
  settlePendingRelay: (requestId: string, result: RelayResult) => void,
) {
  const requestId = crypto.randomUUID();
  const effectiveTimeoutMs =
    Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : defaultTimeoutMs;

  return new Promise<RelayResult>((resolve) => {
    const timer = setTimeout(() => {
      settlePendingRelay(requestId, {
        ok: false,
        error: { code: 'TIMEOUT', message: `JSON-RPC ${method} timed out.` },
      });
    }, effectiveTimeoutMs);

    timer.unref();

    pendingRelay.set(requestId, { timer, resolve });

    const sent = sendBridgeWireFrame(ws, {
      jsonrpc: '2.0',
      id: requestId,
      method,
      ...(params === undefined ? {} : { params }),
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

export function handleRelayFrame(
  frame: NonNullable<ReturnType<typeof parseBridgeWireFrame>>,
  ctx: RelayMessageContext,
) {
  if ('jsonrpc' in frame) {
    if (!ctx.isAuthenticated()) {
      return;
    }

    if ('method' in frame) {
      if (frame.method === 'notifications/tools/list_changed') {
        ctx.onToolsListChanged();
      }

      return;
    }

    if (typeof frame.id === 'string') {
      ctx.settlePendingRelay(
        frame.id,
        'result' in frame
          ? { ok: true, result: frame.result }
          : { ok: false, error: fromJsonRpcError(frame.error) },
      );
    }

    return;
  }

  if (frame.type === 'auth_ok') {
    ctx.onAuthenticated();

    return;
  }

  if (frame.type === 'auth_error') {
    if (frame.code === 'AUTH_FAILED' && ctx.checkRotatedToken(ctx.attemptToken) !== 'mismatch') {
      ctx.onRetryingForRotatedToken();

      ctx.ws.close();

      return;
    }

    ctx.latchAuthFailure(
      frame.code === 'PROTOCOL_MISMATCH' ? 'protocol_mismatch' : 'auth_mismatch',
      frame.message,
    );

    ctx.ws.close();

    ctx.finish();

    return;
  }

  if (ctx.isAuthenticated() && frame.type === 'ping') {
    sendBridgeWireFrame(ctx.ws, { type: 'pong', ts: frame.ts });
  }
}
