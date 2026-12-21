import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_MCP_BRIDGE_PORT } from '@judexlabs/inquest-protocol';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vite-plus/test';
import * as configFileModule from './config-file.ts';
import * as configModule from './config.ts';

interface SubprocessResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
}

interface EnsurePayload {
  configPath: string;
  data: {
    port: number;
    token: string;
    pairedExtensionOrigin: string | null;
  };
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const CONFIG_FILE_MODULE_URL = pathToFileURL(
  path.resolve(import.meta.dirname, 'config-file.ts'),
).href;

const OLD_BAD_ORIGIN_TOKEN = 'old-token-value-must-not-appear-in-stderr-123';
const unitTempDirs: string[] = [];
const subprocessTempDirs: string[] = [];

function createTempHome(targetList: string[]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inquest-mcp-config-test-'));

  targetList.push(dir);

  return dir;
}

function getConfigPath(homeDir: string) {
  return path.join(homeDir, '.inquest', 'mcp-bridge.json');
}

function readDiskConfig(homeDir: string) {
  const raw = fs.readFileSync(getConfigPath(homeDir), 'utf8');

  return JSON.parse(raw) as EnsurePayload['data'];
}

function getFileMode(targetPath: string) {
  return fs.statSync(targetPath).mode & 0o777;
}

function writeRawConfig(homeDir: string, content: string) {
  const configPath = getConfigPath(homeDir);

  fs.mkdirSync(path.dirname(configPath), { recursive: true, mode: 0o700 });

  fs.writeFileSync(configPath, content, { encoding: 'utf8', mode: 0o600 });

  return configPath;
}

function runEnsureInSubprocess(options: {
  homeDir: string;
  argv?: string[];
  env?: Record<string, string>;
}) {
  const script = [
    `import { ensureBridgeConfig } from ${JSON.stringify(CONFIG_FILE_MODULE_URL)};`,
    `const result = ensureBridgeConfig({`,
    `  homeDir: ${JSON.stringify(options.homeDir)},`,
    `  argv: ${JSON.stringify(options.argv ?? [])},`,
    `  env: ${JSON.stringify(options.env ?? {})},`,
    `});`,
    `process.stdout.write(JSON.stringify(result));`,
  ].join('\n');

  return new Promise<SubprocessResult>((resolve, reject) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
      cwd: os.tmpdir(),
      env: { ...process.env, ...options.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');

    child.stderr.setEncoding('utf8');

    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });

    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });

    child.once('error', reject);

    child.once('close', (exitCode) => {
      resolve({ exitCode, stdout, stderr });
    });
  });
}

function removeDirs(targetList: string[]) {
  while (targetList.length > 0) {
    const dir = targetList.pop();

    if (dir !== undefined) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

afterEach(() => {
  removeDirs(unitTempDirs);
});

describe('config lifecycle', () => {
  it('removes resolveMcpBridgeConfig from exports', () => {
    expect('resolveMcpBridgeConfig' in configModule).toBe(false);
    expect('resolveMcpBridgeConfig' in configFileModule).toBe(false);
  });

  it('auto-initializes bridge config with restricted permissions and ignores legacy token inputs', () => {
    const homeDir = createTempHome(unitTempDirs);

    const result = configFileModule.ensureBridgeConfig({
      homeDir,
      argv: ['--token', 'ignored-flag-token'],
      env: {
        INQUEST_MCP_TOKEN: 'ignored-inquest-env-token',
        JUDEX_MCP_TOKEN: 'ignored-env-token',
      },
    });

    const configDir = path.dirname(result.configPath);
    const disk = readDiskConfig(homeDir);

    expect(result.configPath).toBe(getConfigPath(homeDir));
    expect(result.configPath.endsWith(path.join('.inquest', 'mcp-bridge.json'))).toBe(true);
    expect(fs.existsSync(path.join(homeDir, '.judex'))).toBe(false);
    expect(result.data.port).toBe(DEFAULT_MCP_BRIDGE_PORT);
    expect(result.data.token).toMatch(TOKEN_PATTERN);
    expect(result.data.token).not.toBe('ignored-flag-token');
    expect(result.data.token).not.toBe('ignored-inquest-env-token');
    expect(result.data.token).not.toBe('ignored-env-token');
    expect(result.data.pairedExtensionOrigin).toBeNull();
    expect(disk).toEqual(result.data);
    expect(process.platform === 'win32' || getFileMode(configDir) === 0o700).toBe(true);
    expect(process.platform === 'win32' || getFileMode(result.configPath) === 0o600).toBe(true);
  });

  it('resolves port precedence as INQUEST_MCP_PORT > --port > filePort > 17395 and ignores JUDEX_MCP_PORT', () => {
    expect(
      configFileModule.resolveBridgePort(['--port', '18002'], { INQUEST_MCP_PORT: '18003' }, 18001),
    ).toBe(18003);

    expect(configFileModule.resolveBridgePort([], { JUDEX_MCP_PORT: '18009' }, 18001)).toBe(18001);
    expect(configFileModule.resolveBridgePort(['--port', '18002'], {}, 18001)).toBe(18002);
    expect(configFileModule.resolveBridgePort(['--port=18004'], {}, 18001)).toBe(18004);
    expect(configFileModule.resolveBridgePort([], {}, 18001)).toBe(18001);
    expect(configFileModule.resolveBridgePort([], {}, undefined)).toBe(DEFAULT_MCP_BRIDGE_PORT);

    expect(
      configFileModule.resolveBridgePort(
        ['--port', 'not-a-port'],
        { INQUEST_MCP_PORT: '70000' },
        0,
      ),
    ).toBe(DEFAULT_MCP_BRIDGE_PORT);
  });

  it('locks pairing, unpairs with rotation, and recreates deleted config via file store', () => {
    const homeDir = createTempHome(unitTempDirs);
    const store = configModule.createFileBridgeConfigStore({ homeDir });
    const initial = store.load();

    expect(store.configPath).toBe(getConfigPath(homeDir));
    expect(store.port).toBe(DEFAULT_MCP_BRIDGE_PORT);
    expect(initial.pairedExtensionOrigin).toBeNull();

    const locked = store.lockPairing('chrome-extension://abcd');

    expect(locked.token).toBe(initial.token);
    expect(locked.pairedExtensionOrigin).toBe('chrome-extension://abcd');
    expect(readDiskConfig(homeDir)).toEqual(locked);
    expect(() => store.lockPairing('https://example.com')).toThrow();

    const rotated = store.unpairAndRotate();

    expect(rotated.pairedExtensionOrigin).toBeNull();
    expect(rotated.token).toMatch(TOKEN_PATTERN);
    expect(rotated.token).not.toBe(initial.token);
    expect(readDiskConfig(homeDir)).toEqual(rotated);
    expect(process.platform === 'win32' || getFileMode(store.configPath) === 0o600).toBe(true);

    fs.unlinkSync(store.configPath);

    const recreated = store.load();

    expect(recreated.pairedExtensionOrigin).toBeNull();
    expect(recreated.token).toMatch(TOKEN_PATTERN);
    expect(recreated.token).not.toBe(rotated.token);
    expect(readDiskConfig(homeDir)).toEqual(recreated);
  });

  it('preserves file port on lockPairing even when process overrides port', () => {
    const homeDir = createTempHome(unitTempDirs);

    const initial = configFileModule.ensureBridgeConfig({
      homeDir,
      argv: ['--port', '18001'],
    });

    const store = configModule.createFileBridgeConfigStore({
      homeDir,
      argv: ['--port', '18002'],
    });

    const locked = store.lockPairing('chrome-extension://efgh');

    expect(store.port).toBe(18002);
    expect(locked.port).toBe(18002);
    expect(locked.token).toBe(initial.data.token);
    expect(locked.pairedExtensionOrigin).toBe('chrome-extension://efgh');
    expect(readDiskConfig(homeDir).port).toBe(18001);
  });

  it('does not persist ephemeral port overrides when lockPairing or unpairAndRotate updates a portless file', () => {
    const homeDir = createTempHome(unitTempDirs);
    const legacyToken = configFileModule.generateBridgeToken();

    writeRawConfig(homeDir, JSON.stringify({ token: legacyToken }));

    const flagStore = configModule.createFileBridgeConfigStore({
      homeDir,
      argv: ['--port', '18002'],
      env: {},
    });

    const flagLocked = flagStore.lockPairing('chrome-extension://legacyflag');

    expect(flagStore.port).toBe(18002);
    expect(flagLocked.port).toBe(18002);
    expect(flagLocked.token).toBe(legacyToken);
    expect(flagLocked.pairedExtensionOrigin).toBe('chrome-extension://legacyflag');
    expect(readDiskConfig(homeDir).port).toBe(DEFAULT_MCP_BRIDGE_PORT);

    const flagRotated = flagStore.unpairAndRotate();

    expect(flagRotated.port).toBe(18002);
    expect(flagRotated.pairedExtensionOrigin).toBeNull();
    expect(flagRotated.token).not.toBe(legacyToken);
    expect(readDiskConfig(homeDir).port).toBe(DEFAULT_MCP_BRIDGE_PORT);

    writeRawConfig(homeDir, JSON.stringify({ token: legacyToken }));

    const envStore = configModule.createFileBridgeConfigStore({
      homeDir,
      argv: [],
      env: { INQUEST_MCP_PORT: '18003' },
    });

    const envLocked = envStore.lockPairing('chrome-extension://legacyenv');

    expect(envStore.port).toBe(18003);
    expect(envLocked.port).toBe(18003);
    expect(envLocked.token).toBe(legacyToken);
    expect(readDiskConfig(homeDir).port).toBe(DEFAULT_MCP_BRIDGE_PORT);
  });

  it('resets pairing while preserving custom file port or respecting overrides', () => {
    const homeDir = createTempHome(unitTempDirs);

    const first = configFileModule.ensureBridgeConfig({
      homeDir,
      argv: ['--port', '18005'],
    });

    const store = configModule.createFileBridgeConfigStore({ homeDir });

    store.lockPairing('chrome-extension://paired123');

    const resetPreservingPort = configModule.resetBridgePairing({ homeDir });

    expect(resetPreservingPort.configPath).toBe(first.configPath);
    expect(resetPreservingPort.data.port).toBe(18005);
    expect(resetPreservingPort.data.pairedExtensionOrigin).toBeNull();
    expect(resetPreservingPort.data.token).toMatch(TOKEN_PATTERN);
    expect(resetPreservingPort.data.token).not.toBe(first.data.token);
    expect(readDiskConfig(homeDir)).toEqual(resetPreservingPort.data);
    expect(process.platform === 'win32' || getFileMode(first.configPath) === 0o600).toBe(true);

    const resetWithFlag = configModule.resetBridgePairing({
      homeDir,
      argv: ['--port', '18006'],
    });

    expect(resetWithFlag.data.port).toBe(18006);
    expect(resetWithFlag.data.pairedExtensionOrigin).toBeNull();
    expect(resetWithFlag.data.token).not.toBe(resetPreservingPort.data.token);

    const resetWithEnv = configModule.resetBridgePairing({
      homeDir,
      argv: ['--port', '18006'],
      env: { INQUEST_MCP_PORT: '18007' },
    });

    expect(resetWithEnv.data.port).toBe(18007);
    expect(readDiskConfig(homeDir).port).toBe(18007);
  });

  it('parses --reset-pairing flag', () => {
    expect(configModule.parseResetPairingFlag(['--reset-pairing'])).toBe(true);
    expect(configModule.parseResetPairingFlag(['--port', '18000', '--reset-pairing'])).toBe(true);
    expect(configModule.parseResetPairingFlag([])).toBe(false);
    expect(configModule.parseResetPairingFlag(['--port', '18000'])).toBe(false);
  });

  it('generates distinct 43-character base64url tokens', () => {
    const first = configFileModule.generateBridgeToken();
    const second = configFileModule.generateBridgeToken();

    expect(first).toMatch(TOKEN_PATTERN);
    expect(second).toMatch(TOKEN_PATTERN);
    expect(first).not.toBe(second);
  });

  it('supports isolated in-memory bridge config store', () => {
    const store = configModule.createMemoryBridgeConfigStore({ port: 19001 });
    const initial = store.load();

    expect(store.port).toBe(19001);
    expect(initial.port).toBe(19001);
    expect(initial.token).toMatch(TOKEN_PATTERN);
    expect(initial.pairedExtensionOrigin).toBeNull();

    initial.pairedExtensionOrigin = 'chrome-extension://mutated';

    expect(store.load().pairedExtensionOrigin).toBeNull();

    const locked = store.lockPairing('chrome-extension://mem123');

    expect(locked.token).toBe(initial.token);
    expect(locked.pairedExtensionOrigin).toBe('chrome-extension://mem123');
    expect(() => store.lockPairing('http://localhost:3000')).toThrow();

    const rotated = store.unpairAndRotate();

    expect(rotated.pairedExtensionOrigin).toBeNull();
    expect(rotated.token).toMatch(TOKEN_PATTERN);
    expect(rotated.token).not.toBe(initial.token);
  });
});

describe('config subprocess lifecycle', () => {
  let concurrentHome: string;
  let concurrentResults: SubprocessResult[];
  let corruptHome: string;
  let corruptResult: SubprocessResult;
  let emptyTokenHome: string;
  let emptyTokenResult: SubprocessResult;
  let badOriginHome: string;
  let badOriginResult: SubprocessResult;

  beforeAll(async () => {
    concurrentHome = createTempHome(subprocessTempDirs);

    corruptHome = createTempHome(subprocessTempDirs);

    emptyTokenHome = createTempHome(subprocessTempDirs);

    badOriginHome = createTempHome(subprocessTempDirs);

    writeRawConfig(corruptHome, '{not-json');

    writeRawConfig(emptyTokenHome, JSON.stringify({ port: 18000, token: '' }));

    writeRawConfig(
      badOriginHome,
      JSON.stringify({
        port: 18010,
        token: OLD_BAD_ORIGIN_TOKEN,
        pairedExtensionOrigin: 'https://evil.example',
      }),
    );

    [concurrentResults, corruptResult, emptyTokenResult, badOriginResult] = await Promise.all([
      Promise.all(
        Array.from({ length: 6 }, () => runEnsureInSubprocess({ homeDir: concurrentHome })),
      ),
      runEnsureInSubprocess({ homeDir: corruptHome }),
      runEnsureInSubprocess({ homeDir: emptyTokenHome }),
      runEnsureInSubprocess({ homeDir: badOriginHome }),
    ]);
  });

  afterAll(() => {
    removeDirs(subprocessTempDirs);
  });

  it('converges to a single token across 6 concurrent cold-boot processes', () => {
    const parsedResults = concurrentResults.map((entry) => {
      expect(entry.exitCode).toBe(0);
      expect(entry.stderr).toBe('');

      return JSON.parse(entry.stdout) as EnsurePayload;
    });

    const tokens = new Set(parsedResults.map((entry) => entry.data.token));
    const disk = readDiskConfig(concurrentHome);
    const configPath = getConfigPath(concurrentHome);
    const dirEntries = fs.readdirSync(path.dirname(configPath));

    expect(tokens.size).toBe(1);
    expect(disk.token).toMatch(TOKEN_PATTERN);
    expect(disk.token).toBe(parsedResults[0]?.data.token);
    expect(disk.port).toBe(DEFAULT_MCP_BRIDGE_PORT);
    expect(disk.pairedExtensionOrigin).toBeNull();

    expect(process.platform === 'win32' || getFileMode(configPath) === 0o600).toBe(true);

    expect(dirEntries).toEqual(['mcp-bridge.json']);
  });

  it('auto-heals corrupt JSON without printing the new token or local path to stderr', () => {
    const parsed = JSON.parse(corruptResult.stdout) as EnsurePayload;
    const disk = readDiskConfig(corruptHome);

    expect(corruptResult.exitCode).toBe(0);
    expect(corruptResult.stderr).toContain('~/.inquest/mcp-bridge.json');
    expect(corruptResult.stderr).not.toContain(corruptHome);
    expect(corruptResult.stderr).not.toContain(parsed.data.token);
    expect(parsed.data.port).toBe(DEFAULT_MCP_BRIDGE_PORT);
    expect(parsed.data.token).toMatch(TOKEN_PATTERN);
    expect(parsed.data.pairedExtensionOrigin).toBeNull();
    expect(disk).toEqual(parsed.data);

    expect(process.platform === 'win32' || getFileMode(getConfigPath(corruptHome)) === 0o600).toBe(
      true,
    );
  });

  it('auto-heals empty token while preserving parseable port and keeping token and path out of stderr', () => {
    const parsed = JSON.parse(emptyTokenResult.stdout) as EnsurePayload;
    const disk = readDiskConfig(emptyTokenHome);

    expect(emptyTokenResult.exitCode).toBe(0);
    expect(emptyTokenResult.stderr).toContain('~/.inquest/mcp-bridge.json');
    expect(emptyTokenResult.stderr).not.toContain(emptyTokenHome);
    expect(emptyTokenResult.stderr).not.toContain(parsed.data.token);
    expect(parsed.data.port).toBe(18000);
    expect(parsed.data.token).toMatch(TOKEN_PATTERN);
    expect(parsed.data.pairedExtensionOrigin).toBeNull();
    expect(disk).toEqual(parsed.data);

    expect(
      process.platform === 'win32' || getFileMode(getConfigPath(emptyTokenHome)) === 0o600,
    ).toBe(true);
  });

  it('auto-heals invalid pairedExtensionOrigin while preserving parseable port', () => {
    const parsed = JSON.parse(badOriginResult.stdout) as EnsurePayload;
    const disk = readDiskConfig(badOriginHome);

    expect(badOriginResult.exitCode).toBe(0);
    expect(badOriginResult.stderr).toContain('~/.inquest/mcp-bridge.json');
    expect(badOriginResult.stderr).not.toContain(badOriginHome);
    expect(badOriginResult.stderr).not.toContain(OLD_BAD_ORIGIN_TOKEN);
    expect(badOriginResult.stderr).not.toContain(parsed.data.token);
    expect(parsed.data.port).toBe(18010);
    expect(parsed.data.token).toMatch(TOKEN_PATTERN);
    expect(parsed.data.pairedExtensionOrigin).toBeNull();
    expect(disk).toEqual(parsed.data);
  });
});
