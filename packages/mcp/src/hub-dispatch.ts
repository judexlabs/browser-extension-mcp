import type WebSocket from 'ws';
import { type parseBridgeWireFrame, sendBridgeWireFrame } from './auth.ts';
import { runConfigStoreOp } from './config-guard.ts';
import type { BridgeConfigStore } from './config.ts';
import { HUB_MESSAGES } from './hub-helpers.ts';
import { parseToolsListResult, TOOLS_LIST_TIMEOUT_MS } from './hub-tools.ts';
import type { RelayResult } from './hub.ts';
import { MCP_WS_CLOSE_AUTH_FAILED, type JsonRpcId, type McpToolDescriptor } from './wire.ts';
import { resolveToolTimeoutMs } from './wire-constants.ts';

interface AuthenticatedHandlerDeps {
  configStore: BridgeConfigStore;
  getExtensionSocket: () => WebSocket | null;
  getExtensionVersion: () => string | undefined;
  isExtensionConnected: () => boolean;
  checkActiveExtensionAuth: () => 'revoked' | 'unavailable' | 'authorized';
  clearExtensionState: () => void;
  clearHeartbeatTimer: (ws: WebSocket) => void;
  failForExtension: (ws: WebSocket, message: string) => void;
  failConfigUnavailable: (ws: WebSocket) => void;
  failAuth: (
    ws: WebSocket,
    code: 'AUTH_FAILED' | 'PROTOCOL_MISMATCH',
    closeCode: number,
    message: string,
  ) => void;
  settleIfOwner: (wireRequestId: string, ws: WebSocket, result: RelayResult) => void;
  syncToolsFromExtension: (ws: WebSocket, extensionVersion?: string) => void;
  getToolsSnapshot: () => McpToolDescriptor[];
  dispatchToExtension: (
    method: 'tools/list' | 'tools/call',
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    resolve: (result: RelayResult) => void,
    clientSocket?: WebSocket,
  ) => void;
  sendClientReply: (ws: WebSocket, id: JsonRpcId, outcome: RelayResult) => void;
  fromJsonRpcError: (error: { code: number; message: string; data?: unknown }) => {
    code:
      | 'EXTENSION_NOT_CONNECTED'
      | 'AUTH_FAILED'
      | 'PAIRING_LOCKED'
      | 'PROTOCOL_MISMATCH'
      | 'TIMEOUT'
      | 'EXECUTION_FAILED';
    message: string;
  };
}

export function createAuthenticatedHandler(deps: AuthenticatedHandlerDeps) {
  function handleExtensionFrame(
    ws: WebSocket,
    frame: NonNullable<ReturnType<typeof parseBridgeWireFrame>>,
  ) {
    if ('jsonrpc' in frame) {
      if (ws !== deps.getExtensionSocket()) {
        return;
      }

      if ('method' in frame) {
        if (
          frame.method === 'notifications/tools/list_changed' &&
          deps.checkActiveExtensionAuth() === 'authorized'
        ) {
          deps.syncToolsFromExtension(ws, deps.getExtensionVersion());
        }

        return;
      }

      if (typeof frame.id === 'string') {
        deps.settleIfOwner(
          frame.id,
          ws,
          'result' in frame
            ? { ok: true, result: frame.result }
            : { ok: false, error: deps.fromJsonRpcError(frame.error) },
        );
      }

      return;
    }

    if (frame.type !== 'unpair' || ws !== deps.getExtensionSocket()) {
      return;
    }

    const authStatus = deps.checkActiveExtensionAuth();

    if (authStatus === 'revoked') {
      return;
    }

    if (
      authStatus === 'unavailable' ||
      runConfigStoreOp('unpair', () => deps.configStore.unpairAndRotate()) === null
    ) {
      deps.failConfigUnavailable(ws);

      return;
    }

    deps.clearExtensionState();

    deps.clearHeartbeatTimer(ws);

    deps.failForExtension(ws, 'Extension unpaired.');

    sendBridgeWireFrame(ws, { type: 'unpair_ok' });

    ws.close(1000, 'Unpaired');
  }

  function handleClientFrame(
    ws: WebSocket,
    frame: NonNullable<ReturnType<typeof parseBridgeWireFrame>>,
  ) {
    if ('jsonrpc' in frame) {
      if (!('method' in frame) || !('id' in frame)) {
        return;
      }

      const clientRequestId = frame.id;

      if (frame.method === 'tools/list') {
        if (!deps.isExtensionConnected()) {
          deps.sendClientReply(ws, clientRequestId, {
            ok: true,
            result: { tools: deps.getToolsSnapshot() },
          });

          return;
        }

        deps.dispatchToExtension(
          'tools/list',
          frame.params,
          TOOLS_LIST_TIMEOUT_MS,
          (outcome) => {
            const tools = outcome.ok
              ? (parseToolsListResult(outcome.result) ?? deps.getToolsSnapshot())
              : deps.getToolsSnapshot();

            deps.sendClientReply(ws, clientRequestId, { ok: true, result: { tools } });
          },
          ws,
        );

        return;
      }

      deps.dispatchToExtension(
        'tools/call',
        frame.params,
        resolveToolTimeoutMs(),
        (outcome) => deps.sendClientReply(ws, clientRequestId, outcome),
        ws,
      );

      return;
    }

    if (frame.type === 'pair' || frame.type === 'unpair') {
      deps.failAuth(
        ws,
        'AUTH_FAILED',
        MCP_WS_CLOSE_AUTH_FAILED,
        HUB_MESSAGES.clientPairingForbidden,
      );
    }
  }

  return function handleAuthenticated(
    ws: WebSocket,
    role: 'extension' | 'client',
    frame: ReturnType<typeof parseBridgeWireFrame>,
  ) {
    if (frame === null) {
      return;
    }

    if (!('jsonrpc' in frame) && frame.type === 'ping') {
      sendBridgeWireFrame(ws, { type: 'pong', ts: frame.ts });

      return;
    }

    if (role === 'extension') {
      handleExtensionFrame(ws, frame);

      return;
    }

    handleClientFrame(ws, frame);
  };
}
