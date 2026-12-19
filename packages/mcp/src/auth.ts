import crypto from 'node:crypto';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  type McpWireFrame,
} from '@judexlabs/browser-extension-protocol';
import WebSocket from 'ws';

interface ParsedAuthCandidate {
  type: 'auth';
  protocolVersion: unknown;
  token: string;
  role: 'extension' | 'client';
  clientVersion?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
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

export function isAllowedExtensionOrigin(origin: string | undefined) {
  return origin !== undefined && origin.startsWith('chrome-extension://');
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

export function parseMcpWireFrame(raw: WebSocket.RawData) {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawDataToString(raw)) as unknown;
  } catch {
    return null;
  }

  if (!isPlainObject(parsed) || typeof parsed.type !== 'string') {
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

      const candidate: ParsedAuthCandidate = {
        type: 'auth',
        protocolVersion: parsed.protocolVersion,
        token: parsed.token,
        role: parsed.role,
        ...(parsed.clientVersion === undefined ? {} : { clientVersion: parsed.clientVersion }),
      };

      return candidate;
    }

    case 'auth_ok': {
      return parsed.protocolVersion === MCP_BRIDGE_PROTOCOL_VERSION &&
        typeof parsed.hubId === 'string' &&
        typeof parsed.extensionConnected === 'boolean'
        ? (parsed as Extract<McpWireFrame, { type: 'auth_ok' }>)
        : null;
    }

    case 'auth_error': {
      return (parsed.code === 'AUTH_FAILED' || parsed.code === 'PROTOCOL_MISMATCH') &&
        typeof parsed.message === 'string'
        ? (parsed as Extract<McpWireFrame, { type: 'auth_error' }>)
        : null;
    }

    case 'ping':
    case 'pong': {
      return isFiniteNumber(parsed.ts)
        ? (parsed as Extract<McpWireFrame, { type: 'ping' | 'pong' }>)
        : null;
    }

    case 'request': {
      return isNonEmptyString(parsed.requestId) &&
        isNonEmptyString(parsed.method) &&
        (parsed.params === undefined || isPlainObject(parsed.params)) &&
        isFiniteNumber(parsed.timeoutMs)
        ? (parsed as Extract<McpWireFrame, { type: 'request' }>)
        : null;
    }

    case 'response': {
      if (!isNonEmptyString(parsed.requestId) || typeof parsed.ok !== 'boolean') {
        return null;
      }

      if (parsed.ok) {
        return 'data' in parsed
          ? (parsed as Extract<McpWireFrame, { type: 'response'; ok: true }>)
          : null;
      }

      return isPlainObject(parsed.error) &&
        typeof parsed.error.code === 'string' &&
        typeof parsed.error.message === 'string'
        ? (parsed as Extract<McpWireFrame, { type: 'response'; ok: false }>)
        : null;
    }

    default: {
      return null;
    }
  }
}

export function sendMcpWireFrame(ws: WebSocket, frame: McpWireFrame) {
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
