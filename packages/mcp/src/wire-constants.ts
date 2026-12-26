export const MCP_BRIDGE_PROTOCOL_VERSION = 3 as const;

export const DEFAULT_MCP_BRIDGE_PORT = 17395 as const;

export const MCP_WS_CLOSE_AUTH_FAILED = 4001 as const;

export const MCP_WS_CLOSE_PAIRING_LOCKED = 4002 as const;

export const MCP_WS_CLOSE_PROTOCOL_MISMATCH = 4003 as const;

const DEFAULT_MCP_TOOL_TIMEOUT_MS = 30_000;

export function resolveToolTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.INQUEST_MCP_TOOL_TIMEOUT_MS?.trim();

  if (raw === undefined || raw.length === 0) {
    return DEFAULT_MCP_TOOL_TIMEOUT_MS;
  }

  const parsed = Number(raw);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MCP_TOOL_TIMEOUT_MS;
  }

  return parsed;
}
