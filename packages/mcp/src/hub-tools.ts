import {
  computeToolsDigest,
  loadBootstrapTools,
  loadToolsCache,
  saveToolsCacheAtomic,
} from './tools-cache.ts';
import type { JsonRpcErrorFrame, McpToolDescriptor, RelayErrorCode } from './wire.ts';

export const TOOLS_LIST_TIMEOUT_MS = 10_000;

const RELAY_TO_JSONRPC_CODE: Record<RelayErrorCode, number> = {
  EXECUTION_FAILED: -32000,
  EXTENSION_NOT_CONNECTED: -32001,
  AUTH_FAILED: -32002,
  PAIRING_LOCKED: -32003,
  PROTOCOL_MISMATCH: -32004,
  TIMEOUT: -32005,
};

const JSONRPC_TO_RELAY_CODE = new Map<number, RelayErrorCode>([
  [-32001, 'EXTENSION_NOT_CONNECTED'],
  [-32002, 'AUTH_FAILED'],
  [-32003, 'PAIRING_LOCKED'],
  [-32004, 'PROTOCOL_MISMATCH'],
  [-32005, 'TIMEOUT'],
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRelayErrorCode(value: unknown): value is RelayErrorCode {
  return typeof value === 'string' && value in RELAY_TO_JSONRPC_CODE;
}

function normalizeToolDescriptor(raw: unknown): McpToolDescriptor | null {
  if (
    !isPlainRecord(raw) ||
    typeof raw.name !== 'string' ||
    raw.name.trim().length === 0 ||
    (raw.description !== undefined && typeof raw.description !== 'string') ||
    !isPlainRecord(raw.inputSchema)
  ) {
    return null;
  }

  return {
    name: raw.name,
    ...(raw.description === undefined ? {} : { description: raw.description }),
    inputSchema: structuredClone(raw.inputSchema),
  };
}

export function toJsonRpcError(error: {
  code: RelayErrorCode;
  message: string;
}): JsonRpcErrorFrame['error'] {
  return {
    code: RELAY_TO_JSONRPC_CODE[error.code],
    message: error.message,
    data: { relayCode: error.code },
  };
}

export function fromJsonRpcError(error: JsonRpcErrorFrame['error']): {
  code: RelayErrorCode;
  message: string;
} {
  if (isPlainRecord(error.data) && isRelayErrorCode(error.data.relayCode)) {
    return { code: error.data.relayCode, message: error.message };
  }

  return {
    code: JSONRPC_TO_RELAY_CODE.get(error.code) ?? 'EXECUTION_FAILED',
    message: error.message,
  };
}

export function parseToolsListResult(result: unknown): McpToolDescriptor[] | null {
  if (!isPlainRecord(result) || !Array.isArray(result.tools)) {
    return null;
  }

  const tools: McpToolDescriptor[] = [];

  for (const item of result.tools) {
    const normalized = normalizeToolDescriptor(item);

    if (normalized === null) {
      return null;
    }

    tools.push(normalized);
  }

  return tools;
}

interface HubToolsStateOptions {
  homeDir?: string;
  persistCache: boolean;
  onChanged: () => void;
}

export function createHubToolsState(options: HubToolsStateOptions) {
  const initialCache = options.persistCache ? loadToolsCache(options.homeDir) : null;
  const listeners = new Set<() => void>();

  let cachedTools: McpToolDescriptor[] | null = initialCache?.tools ?? null;
  let cachedDigest: string | null = initialCache?.digest ?? null;
  let syncGeneration = 0;

  function getSnapshot(): McpToolDescriptor[] {
    return structuredClone(cachedTools ?? loadBootstrapTools());
  }

  function addListener(listener: () => void) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  function notifyChanged() {
    for (const listener of listeners) {
      try {
        listener();
      } catch {
        process.stderr.write('[inquest-mcp] Warning: tools list change listener failed.\n');
      }
    }

    options.onChanged();
  }

  function beginSync() {
    syncGeneration += 1;

    return syncGeneration;
  }

  function applySyncedResult(generation: number, result: unknown, extensionVersion?: string) {
    if (generation !== syncGeneration) {
      return false;
    }

    const tools = parseToolsListResult(result);

    if (tools === null) {
      process.stderr.write(
        '[inquest-mcp] Warning: Extension returned invalid tools/list payload; keeping previous cache.\n',
      );

      return false;
    }

    const nextDigest = computeToolsDigest(tools);

    if (cachedDigest !== null && nextDigest === cachedDigest) {
      return false;
    }

    cachedTools = tools;

    cachedDigest = nextDigest;

    if (options.persistCache) {
      try {
        saveToolsCacheAtomic(
          {
            tools,
            digest: nextDigest,
            ...(extensionVersion === undefined ? {} : { extensionVersion }),
          },
          options.homeDir,
        );
      } catch {
        process.stderr.write('[inquest-mcp] Warning: Failed to persist tools cache.\n');
      }
    }

    notifyChanged();

    return true;
  }

  return {
    getSnapshot,
    addListener,
    beginSync,
    applySyncedResult,
    invalidateSync: () => {
      syncGeneration += 1;
    },
  };
}
