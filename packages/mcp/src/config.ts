import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_MCP_BRIDGE_PORT } from '@judexlabs/browser-extension-protocol';

export interface BridgeConfigFileData {
  port: number;
  token: string;
  pairedExtensionOrigin: string | null;
}

export interface BridgeConfigStore {
  readonly configPath: string;
  readonly port: number;
  load: () => BridgeConfigFileData;
  lockPairing: (origin: string) => BridgeConfigFileData;
  unpairAndRotate: () => BridgeConfigFileData;
}

interface BridgeConfigOptions {
  argv?: readonly string[];
  env?: NodeJS.ProcessEnv;
  homeDir?: string;
}

interface RawBridgeConfigFile {
  port?: unknown;
  token?: unknown;
  pairedExtensionOrigin?: unknown;
}

const EXTENSION_ORIGIN_PATTERN = /^chrome-extension:\/\/[a-z0-9-]+$/i;
const MAX_CREATE_ATTEMPTS = 5;
const MAX_EMPTY_READ_RETRIES = 10;
const EMPTY_READ_WAIT_MS = 5;
const WAIT_BUFFER = new Int32Array(new SharedArrayBuffer(4));

function isValidExtensionOrigin(value: unknown): value is string {
  return typeof value === 'string' && EXTENSION_ORIGIN_PATTERN.test(value);
}

function assertValidExtensionOrigin(origin: string) {
  if (!isValidExtensionOrigin(origin)) {
    throw new Error('Invalid Chrome extension origin for MCP bridge pairing.');
  }
}

function nonEmptyToken(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

function parsePort(value: unknown) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1 && value <= 65_535 ? value : undefined;
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();

  if (!/^\d+$/.test(trimmed)) {
    return undefined;
  }

  const parsed = Number.parseInt(trimmed, 10);

  return parsed >= 1 && parsed <= 65_535 ? parsed : undefined;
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

function resolveConfigPath(homeDir?: string) {
  return path.join(homeDir ?? os.homedir(), '.judex', 'mcp-bridge.json');
}

function getErrnoCode(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error
    ? (error as NodeJS.ErrnoException).code
    : undefined;
}

function ensureConfigDir(configDir: string) {
  fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });

  if (process.platform !== 'win32') {
    fs.chmodSync(configDir, 0o700);
  }
}

function createTempConfigPath(configDir: string) {
  return path.join(
    configDir,
    `.mcp-bridge.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
}

function serializeBridgeConfig(data: BridgeConfigFileData) {
  return `${JSON.stringify(data, null, 2)}\n`;
}

function writePrivateFile(filePath: string, serialized: string) {
  fs.writeFileSync(filePath, serialized, { encoding: 'utf8', mode: 0o600, flag: 'wx' });

  if (process.platform !== 'win32') {
    fs.chmodSync(filePath, 0o600);
  }
}

function removeTempFile(tmpPath: string) {
  try {
    fs.unlinkSync(tmpPath);
  } catch (error: unknown) {
    if (getErrnoCode(error) !== 'ENOENT') {
      process.stderr.write('[judex-mcp] Warning: Failed to clean up temporary bridge config.\n');
    }
  }
}

function createBridgeConfigAtomic(configPath: string, data: BridgeConfigFileData) {
  const configDir = path.dirname(configPath);

  ensureConfigDir(configDir);

  const serialized = serializeBridgeConfig(data);
  const tmpPath = createTempConfigPath(configDir);

  try {
    writePrivateFile(tmpPath, serialized);

    fs.linkSync(tmpPath, configPath);

    return true;
  } catch (error: unknown) {
    const code = getErrnoCode(error);

    if (code === 'EEXIST') {
      return false;
    }

    if (code === 'EXDEV' || code === 'EPERM' || code === 'ENOTSUP') {
      try {
        writePrivateFile(configPath, serialized);

        return true;
      } catch (fallbackError: unknown) {
        if (getErrnoCode(fallbackError) === 'EEXIST') {
          return false;
        }

        throw fallbackError;
      }
    }

    throw error;
  } finally {
    removeTempFile(tmpPath);
  }
}

function writeBridgeConfigAtomic(configPath: string, data: BridgeConfigFileData) {
  const configDir = path.dirname(configPath);

  ensureConfigDir(configDir);

  const serialized = serializeBridgeConfig(data);
  const tmpPath = createTempConfigPath(configDir);

  try {
    writePrivateFile(tmpPath, serialized);

    fs.renameSync(tmpPath, configPath);
  } catch (error: unknown) {
    removeTempFile(tmpPath);

    throw error;
  }
}

function readConfigState(configPath: string) {
  let raw: string;

  try {
    raw = fs.readFileSync(configPath, 'utf8');
  } catch (error: unknown) {
    if (getErrnoCode(error) === 'ENOENT') {
      return { status: 'missing' as const };
    }

    throw error;
  }

  if (raw.length === 0) {
    return { status: 'empty' as const };
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { status: 'corrupt' as const, filePort: undefined };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { status: 'corrupt' as const, filePort: undefined };
  }

  const record = parsed as RawBridgeConfigFile;
  const filePort = parsePort(record.port);
  const hasValidPort = record.port === undefined || filePort !== undefined;
  const token = nonEmptyToken(record.token);
  const rawOrigin = record.pairedExtensionOrigin;

  const hasValidOrigin =
    rawOrigin === undefined || rawOrigin === null || isValidExtensionOrigin(rawOrigin);

  if (!hasValidPort || token === undefined || !hasValidOrigin) {
    return { status: 'corrupt' as const, filePort };
  }

  return {
    status: 'valid' as const,
    data: {
      port: filePort ?? DEFAULT_MCP_BRIDGE_PORT,
      token,
      pairedExtensionOrigin: rawOrigin ?? null,
    },
    filePort,
  };
}

function readConfigStateWithRetry(configPath: string) {
  for (let retry = 0; retry < MAX_EMPTY_READ_RETRIES; retry += 1) {
    const state = readConfigState(configPath);

    if (state.status !== 'empty') {
      return state;
    }

    Atomics.wait(WAIT_BUFFER, 0, 0, EMPTY_READ_WAIT_MS);
  }

  const finalState = readConfigState(configPath);

  if (finalState.status === 'empty') {
    return { status: 'corrupt' as const, filePort: undefined };
  }

  return finalState;
}

function warnCorruptConfig(configPath: string) {
  process.stderr.write(
    `[judex-mcp] Warning: Existing MCP bridge config at ${configPath} was invalid; regenerated pairing credentials.\n`,
  );
}

function generateDistinctToken(previousToken?: string) {
  let token = generateBridgeToken();

  while (previousToken !== undefined && token === previousToken) {
    token = generateBridgeToken();
  }

  return token;
}

function readExistingForRotation(configPath: string) {
  const state = readConfigStateWithRetry(configPath);

  if (state.status === 'corrupt') {
    warnCorruptConfig(configPath);
  }

  return {
    filePort: state.status === 'missing' ? undefined : state.filePort,
    previousToken: state.status === 'valid' ? state.data.token : undefined,
  };
}

export function generateBridgeToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function parseResetPairingFlag(argv: readonly string[]) {
  return argv.includes('--reset-pairing');
}

export function resolveBridgePort(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  filePort?: unknown,
) {
  return (
    parsePort(env.JUDEX_MCP_PORT) ??
    parsePort(parseFlagValue(argv, '--port')) ??
    parsePort(filePort) ??
    DEFAULT_MCP_BRIDGE_PORT
  );
}

export function ensureBridgeConfig(options: BridgeConfigOptions = {}) {
  const argv = options.argv ?? [];
  const env = options.env ?? process.env;
  const configPath = resolveConfigPath(options.homeDir);

  for (let attempt = 0; attempt < MAX_CREATE_ATTEMPTS; attempt += 1) {
    const state = readConfigStateWithRetry(configPath);

    if (state.status === 'valid') {
      return {
        configPath,
        data: { ...state.data, port: resolveBridgePort(argv, env, state.filePort) },
      };
    }

    if (state.status === 'corrupt') {
      warnCorruptConfig(configPath);

      const data: BridgeConfigFileData = {
        port: resolveBridgePort(argv, env, state.filePort),
        token: generateBridgeToken(),
        pairedExtensionOrigin: null,
      };

      writeBridgeConfigAtomic(configPath, data);

      return { configPath, data };
    }

    const candidate: BridgeConfigFileData = {
      port: resolveBridgePort(argv, env),
      token: generateBridgeToken(),
      pairedExtensionOrigin: null,
    };

    if (createBridgeConfigAtomic(configPath, candidate)) {
      return { configPath, data: candidate };
    }
  }

  throw new Error(`Failed to initialize MCP bridge config at ${configPath}.`);
}

export function resetBridgePairing(options: BridgeConfigOptions = {}) {
  const argv = options.argv ?? [];
  const env = options.env ?? process.env;
  const configPath = resolveConfigPath(options.homeDir);
  const { filePort, previousToken } = readExistingForRotation(configPath);

  const data: BridgeConfigFileData = {
    port: resolveBridgePort(argv, env, filePort),
    token: generateDistinctToken(previousToken),
    pairedExtensionOrigin: null,
  };

  writeBridgeConfigAtomic(configPath, data);

  return { configPath, data };
}

export function createFileBridgeConfigStore(options: BridgeConfigOptions = {}) {
  const argv = options.argv ?? [];
  const env = options.env ?? process.env;
  const initial = ensureBridgeConfig(options);
  const { configPath } = initial;
  const port = initial.data.port;

  return {
    configPath,
    port,
    load: () => ensureBridgeConfig(options).data,
    lockPairing: (origin: string) => {
      assertValidExtensionOrigin(origin);

      const ensured = ensureBridgeConfig(options);
      const latest = readConfigStateWithRetry(configPath);

      const diskPort =
        latest.status === 'valid'
          ? (latest.filePort ?? DEFAULT_MCP_BRIDGE_PORT)
          : ensured.data.port;

      const persisted: BridgeConfigFileData = {
        port: diskPort,
        token: latest.status === 'valid' ? latest.data.token : ensured.data.token,
        pairedExtensionOrigin: origin,
      };

      writeBridgeConfigAtomic(configPath, persisted);

      return { ...persisted, port: resolveBridgePort(argv, env, diskPort) };
    },
    unpairAndRotate: () => {
      const { filePort, previousToken } = readExistingForRotation(configPath);
      const diskPort = filePort ?? DEFAULT_MCP_BRIDGE_PORT;

      const persisted: BridgeConfigFileData = {
        port: diskPort,
        token: generateDistinctToken(previousToken),
        pairedExtensionOrigin: null,
      };

      writeBridgeConfigAtomic(configPath, persisted);

      return { ...persisted, port: resolveBridgePort(argv, env, diskPort) };
    },
  } satisfies BridgeConfigStore;
}

export function createMemoryBridgeConfigStore(
  initial: Partial<BridgeConfigFileData> & { port: number },
) {
  let state: BridgeConfigFileData = {
    port: initial.port,
    token: nonEmptyToken(initial.token) ?? generateBridgeToken(),
    pairedExtensionOrigin: initial.pairedExtensionOrigin ?? null,
  };

  return {
    configPath: 'memory://mcp-bridge.json',
    port: initial.port,
    load: () => ({ ...state }),
    lockPairing: (origin: string) => {
      assertValidExtensionOrigin(origin);

      state = { ...state, pairedExtensionOrigin: origin };

      return { ...state };
    },
    unpairAndRotate: () => {
      state = {
        port: state.port,
        token: generateDistinctToken(state.token),
        pairedExtensionOrigin: null,
      };

      return { ...state };
    },
  } satisfies BridgeConfigStore;
}
