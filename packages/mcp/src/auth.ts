import crypto from 'node:crypto';
import WebSocket from 'ws';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  type BridgeControlFrame,
  type BridgeWireFrame,
  type JsonRpcErrorFrame,
  type JsonRpcId,
  type JsonRpcNotificationFrame,
  type JsonRpcRequestFrame,
  type JsonRpcSuccessFrame,
} from './wire.ts';

interface ParsedAuthCandidate {
  type: 'auth';
  protocolVersion: unknown;
  token: string;
  role: 'extension' | 'client';
  clientVersion?: string;
}

interface ParsedPairCandidate {
  type: 'pair';
  protocolVersion: unknown;
  clientVersion?: string;
}

type ParsedBridgeWireFrame =
  | Exclude<BridgeControlFrame, { type: 'auth' | 'pair' }>
  | ParsedAuthCandidate
  | ParsedPairCandidate
  | JsonRpcRequestFrame
  | JsonRpcNotificationFrame
  | JsonRpcSuccessFrame
  | JsonRpcErrorFrame;

const EXTENSION_ORIGIN_PATTERN = /^chrome-extension:\/\/[a-z0-9-]+$/i;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isJsonRpcId(value: unknown): value is JsonRpcId {
  return typeof value === 'string' || isFiniteNumber(value);
}

function rawDataToString(raw: WebSocket.RawData) {
  if (typeof raw === 'string') {
    return raw;
  }

  if (Buffer.isBuffer(raw)) {
    return raw.toString('utf8');
  }

  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString('utf8');
  }

  return Buffer.from(raw).toString('utf8');
}

function parseJsonRpcFrame(parsed: Record<string, unknown>): ParsedBridgeWireFrame | null {
  if ('method' in parsed) {
    if (parsed.params !== undefined && !isPlainObject(parsed.params)) {
      return null;
    }

    const paramsPart = parsed.params === undefined ? {} : { params: parsed.params };

    if (parsed.method === 'notifications/tools/list_changed' && !('id' in parsed)) {
      return {
        jsonrpc: '2.0',
        method: 'notifications/tools/list_changed',
        ...paramsPart,
      };
    }

    if (
      (parsed.method === 'tools/list' || parsed.method === 'tools/call') &&
      isJsonRpcId(parsed.id)
    ) {
      return {
        jsonrpc: '2.0',
        id: parsed.id,
        method: parsed.method,
        ...paramsPart,
      };
    }

    return null;
  }

  const hasResult = 'result' in parsed;
  const hasError = 'error' in parsed;

  if (hasResult === hasError) {
    return null;
  }

  if (hasResult) {
    return isJsonRpcId(parsed.id) ? { jsonrpc: '2.0', id: parsed.id, result: parsed.result } : null;
  }

  if (
    !('id' in parsed) ||
    (parsed.id !== null && !isJsonRpcId(parsed.id)) ||
    !isPlainObject(parsed.error) ||
    !isFiniteNumber(parsed.error.code) ||
    typeof parsed.error.message !== 'string'
  ) {
    return null;
  }

  return {
    jsonrpc: '2.0',
    id: parsed.id,
    error: {
      code: parsed.error.code,
      message: parsed.error.message,
      ...('data' in parsed.error ? { data: parsed.error.data } : {}),
    },
  };
}

function parseControlFrame(parsed: Record<string, unknown>): ParsedBridgeWireFrame | null {
  if (typeof parsed.type !== 'string') {
    return null;
  }

  switch (parsed.type) {
    case 'auth': {
      if (
        typeof parsed.token !== 'string' ||
        (parsed.role !== 'extension' && parsed.role !== 'client') ||
        (parsed.clientVersion !== undefined && typeof parsed.clientVersion !== 'string')
      ) {
        return null;
      }

      return {
        type: 'auth',
        protocolVersion: parsed.protocolVersion,
        token: parsed.token,
        role: parsed.role,
        ...(parsed.clientVersion === undefined ? {} : { clientVersion: parsed.clientVersion }),
      };
    }

    case 'auth_ok': {
      if (
        parsed.protocolVersion !== MCP_BRIDGE_PROTOCOL_VERSION ||
        typeof parsed.hubId !== 'string' ||
        typeof parsed.extensionConnected !== 'boolean'
      ) {
        return null;
      }

      return {
        type: 'auth_ok',
        protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
        hubId: parsed.hubId,
        extensionConnected: parsed.extensionConnected,
      };
    }

    case 'auth_error': {
      return (parsed.code === 'AUTH_FAILED' || parsed.code === 'PROTOCOL_MISMATCH') &&
        typeof parsed.message === 'string'
        ? { type: 'auth_error', code: parsed.code, message: parsed.message }
        : null;
    }

    case 'pair': {
      if (parsed.clientVersion !== undefined && typeof parsed.clientVersion !== 'string') {
        return null;
      }

      return {
        type: 'pair',
        protocolVersion: parsed.protocolVersion,
        ...(parsed.clientVersion === undefined ? {} : { clientVersion: parsed.clientVersion }),
      };
    }

    case 'pair_ok': {
      if (
        parsed.protocolVersion !== MCP_BRIDGE_PROTOCOL_VERSION ||
        !isNonEmptyString(parsed.token) ||
        typeof parsed.hubId !== 'string' ||
        typeof parsed.extensionConnected !== 'boolean'
      ) {
        return null;
      }

      return {
        type: 'pair_ok',
        protocolVersion: MCP_BRIDGE_PROTOCOL_VERSION,
        token: parsed.token,
        hubId: parsed.hubId,
        extensionConnected: parsed.extensionConnected,
      };
    }

    case 'pair_error': {
      return (parsed.code === 'PAIRING_LOCKED' || parsed.code === 'PROTOCOL_MISMATCH') &&
        typeof parsed.message === 'string'
        ? { type: 'pair_error', code: parsed.code, message: parsed.message }
        : null;
    }

    case 'unpair': {
      return { type: 'unpair' };
    }

    case 'unpair_ok': {
      return { type: 'unpair_ok' };
    }

    case 'ping':
    case 'pong': {
      return isFiniteNumber(parsed.ts) ? { type: parsed.type, ts: parsed.ts } : null;
    }

    default: {
      return null;
    }
  }
}

export function isAllowedExtensionOrigin(origin: string | undefined) {
  return origin !== undefined && EXTENSION_ORIGIN_PATTERN.test(origin);
}

export function isAllowedClientOrigin(origin: string | undefined) {
  return origin === undefined;
}

export function verifyTokenTimingSafe(expected: string, actual: string) {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');

  if (expectedBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function parseBridgeWireFrame(raw: WebSocket.RawData): ParsedBridgeWireFrame | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawDataToString(raw)) as unknown;
  } catch {
    return null;
  }

  if (!isPlainObject(parsed)) {
    return null;
  }

  if (parsed.jsonrpc === '2.0') {
    return parseJsonRpcFrame(parsed);
  }

  return parseControlFrame(parsed);
}

export function sendBridgeWireFrame(ws: WebSocket, frame: BridgeWireFrame) {
  if (ws.readyState !== WebSocket.OPEN) {
    return false;
  }

  try {
    ws.send(JSON.stringify(frame));

    return true;
  } catch {
    ws.terminate();

    return false;
  }
}
