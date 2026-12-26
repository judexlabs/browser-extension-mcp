import { DEFAULT_MCP_BRIDGE_PORT } from './wire.ts';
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
  readonly homeDir?: string;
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

function updatePairingFile(
  options: BridgeConfigOptions,
  configPath: string,
  nextPairing: (
    previousToken: string | undefined,
  ) => Pick<BridgeConfigFileData, 'token' | 'pairedExtensionOrigin'>,
) {
  const argv = options.argv ?? [];
  const env = options.env ?? process.env;
  const snapshot = readBridgeConfigForUpdate(options.homeDir);
  const diskPort = snapshot.filePort ?? DEFAULT_MCP_BRIDGE_PORT;

  const persisted: BridgeConfigFileData = {
    port: diskPort,
    ...nextPairing(snapshot.data?.token),
  };

  writeBridgeConfigAtomic(configPath, persisted);

  return { ...persisted, port: resolveBridgePort(argv, env, diskPort) };
}

export function createFileBridgeConfigStore(options: BridgeConfigOptions = {}) {
  const initial = ensureBridgeConfig(options);
  const { configPath } = initial;
  const port = initial.data.port;

  return {
    configPath,
    port,
    ...(options.homeDir === undefined ? {} : { homeDir: options.homeDir }),
    load: () => ensureBridgeConfig(options).data,
    lockPairing: (origin: string) => {
      assertValidExtensionOrigin(origin);

      return updatePairingFile(options, configPath, (previousToken) => ({
        token: previousToken ?? generateBridgeToken(),
        pairedExtensionOrigin: origin,
      }));
    },
    unpairAndRotate: () =>
      updatePairingFile(options, configPath, (previousToken) => ({
        token: generateDistinctToken(previousToken),
        pairedExtensionOrigin: null,
      })),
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
