import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_MCP_BRIDGE_PORT } from '@judexlabs/browser-extension-protocol';

interface BridgeConfigFile {
  port?: unknown;
  token?: unknown;
}

function nonEmptyString(value: unknown) {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }

  return undefined;
}

function parsePort(value: unknown) {
  if (typeof value === 'number') {
    if (Number.isInteger(value) && value >= 1 && value <= 65_535) {
      return value;
    }

    return undefined;
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();

  if (!/^\d+$/.test(trimmed)) {
    return undefined;
  }

  const parsed = Number.parseInt(trimmed, 10);

  if (parsed >= 1 && parsed <= 65_535) {
    return parsed;
  }

  return undefined;
}

function parseFlagValue(argv: readonly string[], flag: string) {
  const prefix = `${flag}=`;
  let value: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === undefined) {
      continue;
    }

    if (arg === flag) {
      const next = argv[index + 1];

      if (next !== undefined) {
        value = next;

        index += 1;
      }
    } else if (arg.startsWith(prefix)) {
      value = arg.slice(prefix.length);
    }
  }

  return value;
}

function readConfigFile(configPath: string) {
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;

    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as BridgeConfigFile;
    }

    return {};
  } catch (error: unknown) {
    const err = error as NodeJS.ErrnoException;

    if (err.code !== 'ENOENT') {
      process.stderr.write('[judex-mcp] Failed to parse MCP bridge config file.\n');
    }

    return {};
  }
}

export function resolveMcpBridgeConfig(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  homeDir?: string,
) {
  const resolvedHome = homeDir ?? os.homedir();
  const configPath = path.join(resolvedHome, '.judex', 'mcp-bridge.json');
  const fileConfig = readConfigFile(configPath);
  const flagToken = parseFlagValue(argv, '--token');
  const flagPort = parseFlagValue(argv, '--port');

  const token =
    nonEmptyString(env.JUDEX_MCP_TOKEN) ??
    nonEmptyString(flagToken) ??
    nonEmptyString(fileConfig.token) ??
    '';

  const port =
    parsePort(env.JUDEX_MCP_PORT) ??
    parsePort(flagPort) ??
    parsePort(fileConfig.port) ??
    DEFAULT_MCP_BRIDGE_PORT;

  return { port, token, configPath };
}
