import type WebSocket from 'ws';
import { type parseBridgeWireFrame, sendBridgeWireFrame, verifyTokenTimingSafe } from './auth.ts';
import { runConfigStoreOp } from './config-guard.ts';
import type { BridgeConfigStore } from './config.ts';
import { HUB_MESSAGES } from './hub-helpers.ts';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_WS_CLOSE_AUTH_FAILED,
  MCP_WS_CLOSE_PAIRING_LOCKED,
  MCP_WS_CLOSE_PROTOCOL_MISMATCH,
} from './wire.ts';

interface ExtensionAuthState {
  origin: string;
  token: string;
  clientVersion?: string;
}

interface HandshakeDeps {
  configStore: BridgeConfigStore;
  hubId: string;
  hasActiveExtension: () => boolean;
  isExtensionConnected: () => boolean;
  revokeActiveExtension: () => void;
  clearAuthTimer: (ws: WebSocket) => void;
  promoteExtensionSocket: (ws: WebSocket, nextAuth: ExtensionAuthState) => void;
  startHeartbeat: (ws: WebSocket, role: 'extension' | 'client') => void;
  onExtensionReady: (ws: WebSocket, clientVersion?: string) => void;
  completeAuth: (
    ws: WebSocket,
    role: 'extension' | 'client',
    nextExtensionAuth?: ExtensionAuthState,
  ) => void;
  failAuth: (
    ws: WebSocket,
    code: 'AUTH_FAILED' | 'PROTOCOL_MISMATCH',
    closeCode: number,
    message: string,
  ) => void;
  failPair: (
    ws: WebSocket,
    code: 'PAIRING_LOCKED' | 'PROTOCOL_MISMATCH',
    closeCode: number,
    message: string,
  ) => void;
  failConfigUnavailable: (ws: WebSocket) => void;
}

export function createHandshakeHandler(deps: HandshakeDeps) {
  function handlePairFrame(
    ws: WebSocket,
    role: 'extension' | 'client',
    origin: string | undefined,
    protocolVersion: unknown,
    clientVersion?: string,
  ) {
    if (role !== 'extension' || origin === undefined) {
      deps.failAuth(
        ws,
        'AUTH_FAILED',
        MCP_WS_CLOSE_AUTH_FAILED,
        HUB_MESSAGES.clientPairingForbidden,
      );

      return false;
    }

    if (protocolVersion !== MCP_BRIDGE_PROTOCOL_VERSION) {
      deps.failPair(
        ws,
        'PROTOCOL_MISMATCH',
        MCP_WS_CLOSE_PROTOCOL_MISMATCH,
        HUB_MESSAGES.protocolMismatch,
      );

      return false;
    }

    const current = runConfigStoreOp('pair-load', () => deps.configStore.load());

    if (current === null) {
      deps.failConfigUnavailable(ws);

      return false;
    }

    if (current.pairedExtensionOrigin !== null) {
      deps.failPair(ws, 'PAIRING_LOCKED', MCP_WS_CLOSE_PAIRING_LOCKED, HUB_MESSAGES.pairingLocked);

      return false;
    }

    const locked = runConfigStoreOp('pair-lock', () => deps.configStore.lockPairing(origin));

    if (locked === null) {
      deps.failConfigUnavailable(ws);

      return false;
    }

    if (deps.hasActiveExtension()) {
      deps.revokeActiveExtension();
    }

    deps.clearAuthTimer(ws);

    deps.promoteExtensionSocket(ws, {
      origin,
      token: locked.token,
      ...(clientVersion === undefined ? {} : { clientVersion }),
    });

    deps.startHeartbeat(ws, 'extension');

    sendBridgeWireFrame(ws, {
      type: 'pair_ok',
      protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
      token: locked.token,
      hubId: deps.hubId,
      extensionConnected: deps.isExtensionConnected(),
    });

    deps.onExtensionReady(ws, clientVersion);

    return true;
  }

  return function handleUnauthenticated(
    ws: WebSocket,
    role: 'extension' | 'client',
    origin: string | undefined,
    frame: ReturnType<typeof parseBridgeWireFrame>,
  ) {
    if (frame !== null && !('jsonrpc' in frame) && frame.type === 'pair') {
      return handlePairFrame(ws, role, origin, frame.protocolVersion, frame.clientVersion);
    }

    if (frame === null || 'jsonrpc' in frame || frame.type !== 'auth') {
      deps.failAuth(ws, 'AUTH_FAILED', MCP_WS_CLOSE_AUTH_FAILED, 'Authentication required.');

      return false;
    }

    if (frame.protocolVersion !== MCP_BRIDGE_PROTOCOL_VERSION) {
      deps.failAuth(
        ws,
        'PROTOCOL_MISMATCH',
        MCP_WS_CLOSE_PROTOCOL_MISMATCH,
        HUB_MESSAGES.protocolMismatch,
      );

      return false;
    }

    const current = runConfigStoreOp('auth-load', () => deps.configStore.load());

    if (current === null) {
      deps.failConfigUnavailable(ws);

      return false;
    }

    if (frame.role !== role || !verifyTokenTimingSafe(current.token, frame.token)) {
      deps.failAuth(ws, 'AUTH_FAILED', MCP_WS_CLOSE_AUTH_FAILED, 'Authentication failed.');

      return false;
    }

    if (role === 'extension') {
      if (
        origin === undefined ||
        (current.pairedExtensionOrigin !== null && current.pairedExtensionOrigin !== origin)
      ) {
        deps.failAuth(ws, 'AUTH_FAILED', MCP_WS_CLOSE_AUTH_FAILED, 'Authentication failed.');

        return false;
      }

      const locked =
        current.pairedExtensionOrigin === null
          ? runConfigStoreOp('auth-lock', () => deps.configStore.lockPairing(origin))
          : current;

      if (locked === null) {
        deps.failConfigUnavailable(ws);

        return false;
      }

      deps.completeAuth(ws, 'extension', {
        origin,
        token: locked.token,
        ...(frame.clientVersion === undefined ? {} : { clientVersion: frame.clientVersion }),
      });

      return true;
    }

    deps.completeAuth(ws, 'client');

    return true;
  };
}
