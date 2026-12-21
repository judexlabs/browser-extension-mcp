import { DEFAULT_MCP_BRIDGE_PORT } from '@judexlabs/browser-extension-protocol';
import {
  ensureBridgeConfig,
  generateBridgeToken,
  isValidExtensionOrigin,
  readBridgeConfigForUpdate,
  resolveBridgePort,
  writeBridgeConfigAtomic,
} from './config-file.ts';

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

function assertValidExtensionOrigin(origin: string) {
  if (!isValidExtensionOrigin(origin)) {
    throw new Error('Invalid Chrome extension origin for MCP bridge pairing.');
  }
}

function nonEmptyToken(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

function generateDistinctToken(previousToken?: string) {
  let token = generateBridgeToken();

  while (previousToken !== undefined && token === previousToken) {
    token = generateBridgeToken();
  }

  return token;
}

export function parseResetPairingFlag(argv: readonly string[]) {
  return argv.includes('--reset-pairing');
}

export function resetBridgePairing(options: BridgeConfigOptions = {}) {
  const argv = options.argv ?? [];
  const env = options.env ?? process.env;
  const snapshot = readBridgeConfigForUpdate(options.homeDir);

  const data: BridgeConfigFileData = {
    port: resolveBridgePort(argv, env, snapshot.filePort),
    token: generateDistinctToken(snapshot.data?.token),
    pairedExtensionOrigin: null,
  };

  writeBridgeConfigAtomic(snapshot.configPath, data);

  return { configPath: snapshot.configPath, data };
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
      const snapshot = readBridgeConfigForUpdate(options.homeDir);
      const diskPort = snapshot.filePort ?? ensured.data.port;

      const persisted: BridgeConfigFileData = {
        port: diskPort,
        token: snapshot.data?.token ?? ensured.data.token,
        pairedExtensionOrigin: origin,
      };

      writeBridgeConfigAtomic(configPath, persisted);

      return { ...persisted, port: resolveBridgePort(argv, env, diskPort) };
    },
    unpairAndRotate: () => {
      const snapshot = readBridgeConfigForUpdate(options.homeDir);
      const diskPort = snapshot.filePort ?? DEFAULT_MCP_BRIDGE_PORT;

      const persisted: BridgeConfigFileData = {
        port: diskPort,
        token: generateDistinctToken(snapshot.data?.token),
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
