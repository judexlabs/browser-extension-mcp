import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import mcpPackageJson from '../package.json' with { type: 'json' };

const CLI_PATH = path.resolve(import.meta.dirname, '..', 'dist', 'cli.js');
const OLD_FAKE_TOKEN = 'test-old-token-never-print-987654';
const PAIRED_ORIGIN = 'chrome-extension://abcdefghijklmnop';

interface CliSessionResult {
  initResponse: Record<string, unknown>;
  listResponse: Record<string, unknown>;
  toolCallResponse: Record<string, unknown> | null;
  stdoutLines: string[];
  stderrText: string;
  exitCode: number | null;
}

interface ResetCommandResult {
  stdoutText: string;
  stderrText: string;
  exitCode: number | null;
}

const tempDirs: string[] = [];
let cleanHomeDir: string;
let cleanHomePort: number;
let resetHomeDir: string;
let resetHomePort: number;
let unwritableHomeDir: string;
let cleanSession: CliSessionResult;
let resetResult: ResetCommandResult;
let unwritableHomeSession: CliSessionResult;

async function getFreePort() {
  return await new Promise<number>((resolve, reject) => {
    const server = net.createServer();

    server.once('error', reject);

    server.listen(0, '127.0.0.1', () => {
      const address = server.address();

      if (address === null || typeof address === 'string') {
        server.close(() => reject(new Error('Failed to obtain ephemeral port.')));

        return;
      }

      const { port } = address;

      server.close((error) => {
        if (error !== null && error !== undefined) {
          reject(error);
        } else {
          resolve(port);
        }
      });
    });
  });
}

async function runCliSession(options: { env: NodeJS.ProcessEnv; sendToolCall?: boolean }) {
  const child = spawn(process.execPath, [CLI_PATH], {
    cwd: os.tmpdir(),
    env: options.env,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const stdoutLines: string[] = [];
  let stderrText = '';
  const rl = readline.createInterface({ input: child.stdout });

  rl.on('line', (line) => {
    stdoutLines.push(line);
  });

  child.stderr.setEncoding('utf8');

  child.stderr.on('data', (chunk: string) => {
    stderrText += chunk;
  });

  const waitForJsonId = (id: number) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);

        rl.off('line', onLine);

        child.off('error', onError);

        child.off('exit', onEarlyExit);
      };

      const timer = setTimeout(() => {
        cleanup();

        reject(new Error(`Timed out waiting for JSON-RPC id ${id}. stderr=${stderrText}`));
      }, 10_000);

      const onError = (error: Error) => {
        cleanup();

        reject(error);
      };

      const onEarlyExit = (code: number | null) => {
        cleanup();

        reject(new Error(`CLI exited early with code ${String(code)}. stderr=${stderrText}`));
      };

      const onLine = (line: string) => {
        let parsed: Record<string, unknown>;

        try {
          parsed = JSON.parse(line) as Record<string, unknown>;
        } catch {
          cleanup();

          reject(new Error(`Non-JSON line on stdout: ${line}`));

          return;
        }

        if (parsed.id === id) {
          cleanup();

          resolve(parsed);
        }
      };

      rl.on('line', onLine);

      child.once('error', onError);

      child.once('exit', onEarlyExit);

      for (const existing of stdoutLines) {
        onLine(existing);
      }
    });

  const writeMessage = (payload: unknown) => {
    child.stdin.write(`${JSON.stringify(payload)}\n`);
  };

  writeMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'inquest-cli-test', version: '0.1.0' },
    },
  });

  const initResponse = await waitForJsonId(1);

  writeMessage({ jsonrpc: '2.0', method: 'notifications/initialized' });

  writeMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });

  const listResponse = await waitForJsonId(2);

  let toolCallResponse: Record<string, unknown> | null = null;

  if (options.sendToolCall === true) {
    writeMessage({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'inquest_list_tabs', arguments: {} },
    });

    toolCallResponse = await waitForJsonId(3);
  }

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL');

      reject(new Error(`CLI did not exit on stdin EOF. stderr=${stderrText}`));
    }, 5_000);

    child.once('exit', (code) => {
      clearTimeout(timer);

      rl.close();

      resolve(code);
    });

    child.stdin.end();
  });

  return {
    initResponse,
    listResponse,
    toolCallResponse,
    stdoutLines,
    stderrText,
    exitCode,
  } satisfies CliSessionResult;
}

async function runResetPairingCli(env: NodeJS.ProcessEnv) {
  return await new Promise<ResetCommandResult>((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_PATH, '--reset-pairing'], {
      cwd: os.tmpdir(),
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdoutText = '';
    let stderrText = '';

    child.stdout.setEncoding('utf8');

    child.stdout.on('data', (chunk: string) => {
      stdoutText += chunk;
    });

    child.stderr.setEncoding('utf8');

    child.stderr.on('data', (chunk: string) => {
      stderrText += chunk;
    });

    const timer = setTimeout(() => {
      child.kill('SIGKILL');

      reject(new Error(`--reset-pairing CLI timed out. stderr=${stderrText}`));
    }, 10_000);

    child.once('error', (error) => {
      clearTimeout(timer);

      reject(error);
    });

    child.once('exit', (code) => {
      clearTimeout(timer);

      resolve({ stdoutText, stderrText, exitCode: code });
    });
  });
}

beforeAll(async () => {
  cleanHomeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'inquest-cli-clean-'));

  resetHomeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'inquest-cli-reset-'));

  unwritableHomeDir = await fs.mkdtemp(path.join(os.tmpdir(), 'inquest-cli-unwritable-'));

  tempDirs.push(cleanHomeDir, resetHomeDir, unwritableHomeDir);

  await fs.writeFile(path.join(unwritableHomeDir, '.inquest'), 'blocking file', 'utf8');

  let unwritablePort: number;

  [cleanHomePort, resetHomePort, unwritablePort] = await Promise.all([
    getFreePort(),
    getFreePort(),
    getFreePort(),
  ]);

  const resetConfigDir = path.join(resetHomeDir, '.inquest');

  await fs.mkdir(resetConfigDir, { recursive: true, mode: 0o700 });

  await fs.writeFile(
    path.join(resetConfigDir, 'mcp-bridge.json'),
    JSON.stringify({
      port: resetHomePort,
      token: OLD_FAKE_TOKEN,
      pairedExtensionOrigin: PAIRED_ORIGIN,
    }),
    { encoding: 'utf8', mode: 0o600 },
  );

  [cleanSession, resetResult, unwritableHomeSession] = await Promise.all([
    runCliSession({
      env: {
        ...process.env,
        HOME: cleanHomeDir,
        INQUEST_MCP_PORT: String(cleanHomePort),
      },
      sendToolCall: true,
    }),
    runResetPairingCli({
      ...process.env,
      HOME: resetHomeDir,
    }),
    runCliSession({
      env: {
        ...process.env,
        HOME: unwritableHomeDir,
        INQUEST_MCP_PORT: String(unwritablePort),
      },
      sendToolCall: true,
    }),
  ]);
});

afterAll(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();

    if (dir !== undefined) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
});

describe('inquest-mcp CLI bundle', () => {
  it('outputs an executable ESM bundle starting with #!/usr/bin/env node', async () => {
    const stat = await fs.stat(CLI_PATH);
    const content = await fs.readFile(CLI_PATH, 'utf8');
    const bootstrapStat = await fs.stat(path.join(path.dirname(CLI_PATH), 'bootstrap-tools.json'));

    expect(content.startsWith('#!/usr/bin/env node')).toBe(true);
    expect((stat.mode & 0o111) !== 0).toBe(true);
    expect(bootstrapStat.isFile()).toBe(true);
  });

  it('auto-creates 0600 bridge config on clean HOME, serves 16 tools, never prints token, and returns EXTENSION_NOT_CONNECTED', async () => {
    expect(cleanSession.exitCode).toBe(0);
    expect(cleanSession.stdoutLines.length).toBeGreaterThanOrEqual(3);

    for (const line of cleanSession.stdoutLines) {
      expect(() => JSON.parse(line)).not.toThrow();
    }

    const configPath = path.join(cleanHomeDir, '.inquest', 'mcp-bridge.json');

    const [configStat, dirStat, configRaw] = await Promise.all([
      fs.stat(configPath),
      fs.stat(path.dirname(configPath)),
      fs.readFile(configPath, 'utf8'),
    ]);

    expect(process.platform === 'win32' || (dirStat.mode & 0o777) === 0o700).toBe(true);
    expect(process.platform === 'win32' || (configStat.mode & 0o777) === 0o600).toBe(true);

    const configData = JSON.parse(configRaw) as {
      port: number;
      token: string;
      pairedExtensionOrigin: string | null;
    };

    expect(configData.port).toBe(cleanHomePort);
    expect(typeof configData.token).toBe('string');
    expect(configData.token.length).toBeGreaterThan(0);
    expect(configData.pairedExtensionOrigin).toBeNull();

    expect(cleanSession.stdoutLines.join('\n')).not.toContain(configData.token);
    expect(cleanSession.stderrText).not.toContain(configData.token);

    const listResult = cleanSession.listResponse.result as { tools: Array<{ name: string }> };

    expect(listResult.tools.map((tool) => tool.name).sort()).toEqual([
      'inquest_capture_viewport',
      'inquest_clear_overlay',
      'inquest_focus_target',
      'inquest_get_design_spec',
      'inquest_get_dossier',
      'inquest_get_page_state',
      'inquest_get_review_notes',
      'inquest_get_seo_geo_report',
      'inquest_list_tabs',
      'inquest_preview_theme',
      'inquest_probe_element',
      'inquest_resolve_review_notes',
      'inquest_restore_theme',
      'inquest_run',
      'inquest_run_seo_geo',
      'inquest_set_design_spec',
    ]);

    const callResult = cleanSession.toolCallResponse?.result as {
      isError?: boolean;
      content: Array<{ text?: string }>;
    };

    expect(callResult.isError).toBe(true);
    expect(callResult.content[0]?.text).toContain('EXTENSION_NOT_CONNECTED');
    expect(callResult.content[0]?.text).not.toContain('AUTH_FAILED');

    const initResult = cleanSession.initResponse.result as {
      capabilities?: { tools?: { listChanged?: boolean } };
      instructions?: unknown;
      serverInfo?: {
        name?: string;
        version?: string;
        title?: unknown;
        icons?: Array<{ src?: unknown; mimeType?: unknown; sizes?: unknown }>;
      };
    };

    expect(initResult.capabilities?.tools?.listChanged).toBe(true);

    expect(initResult.serverInfo?.name).toBe('inquest');
    expect(initResult.serverInfo?.version).toBe(mcpPackageJson.version);
    expect(initResult.serverInfo?.title).toBe('Inquest');

    const serverIcon = initResult.serverInfo?.icons?.[0];

    expect(serverIcon?.mimeType).toBe('image/svg+xml');
    expect(serverIcon?.sizes).toEqual(['any']);
    expect(typeof serverIcon?.src).toBe('string');

    const iconSrc = serverIcon?.src as string;

    expect(iconSrc.startsWith('data:image/svg+xml;base64,')).toBe(true);

    const decodedIconSvg = Buffer.from(
      iconSrc.replace('data:image/svg+xml;base64,', ''),
      'base64',
    ).toString('utf8');

    expect(decodedIconSvg).toContain('M 50 10 A 40 40 0 1 1 10 50 H 30 A 20 20 0 0 0 50 70 Z');
    expect(decodedIconSvg).toContain('M 10.62 43 A 40 40 0 0 1 43 10.62 V 43 Z');

    expect(typeof initResult.instructions).toBe('string');

    const instructions = initResult.instructions as string;

    expect(instructions.trim().length).toBeGreaterThan(0);
    expect(Buffer.byteLength(instructions, 'utf8')).toBeLessThanOrEqual(500);
    expect(instructions).toContain('inquest_run');
    expect(instructions).toContain('showOverlay');
    expect(instructions).not.toContain('.judex/');
  });

  it('rotates token, clears pairedExtensionOrigin, prints non-secret guidance to stderr, and exits 0 on --reset-pairing', async () => {
    expect(resetResult.exitCode).toBe(0);
    expect(resetResult.stdoutText).toBe('');

    expect(resetResult.stderrText).toContain(
      `[inquest-mcp] Pairing reset for 127.0.0.1:${resetHomePort}.`,
    );

    expect(resetResult.stderrText).toContain('Re-pair');

    const configPath = path.join(resetHomeDir, '.inquest', 'mcp-bridge.json');

    const [configStat, updatedRaw] = await Promise.all([
      fs.stat(configPath),
      fs.readFile(configPath, 'utf8'),
    ]);

    expect(process.platform === 'win32' || (configStat.mode & 0o777) === 0o600).toBe(true);

    const updated = JSON.parse(updatedRaw) as {
      port: number;
      token: string;
      pairedExtensionOrigin: string | null;
    };

    expect(updated.port).toBe(resetHomePort);
    expect(updated.pairedExtensionOrigin).toBeNull();
    expect(updated.token.length).toBeGreaterThan(0);
    expect(updated.token).not.toBe(OLD_FAKE_TOKEN);

    expect(resetResult.stderrText).not.toContain(OLD_FAKE_TOKEN);
    expect(resetResult.stderrText).not.toContain(updated.token);
  });

  it('keeps stdout JSON-RPC clean, logs a diagnostic to stderr, and returns EXECUTION_FAILED when HOME/.inquest is unwritable', () => {
    expect(unwritableHomeSession.exitCode).toBe(0);
    expect(unwritableHomeSession.stdoutLines.length).toBeGreaterThanOrEqual(3);

    for (const line of unwritableHomeSession.stdoutLines) {
      expect(() => JSON.parse(line)).not.toThrow();
    }

    expect(unwritableHomeSession.stderrText).toContain('~/.inquest/mcp-bridge.json');
    expect(unwritableHomeSession.stderrText).toMatch(/\([A-Za-z0-9_ ]+\)/);
    expect(unwritableHomeSession.stderrText).not.toContain(unwritableHomeDir);

    const callResult = unwritableHomeSession.toolCallResponse?.result as {
      isError?: boolean;
      content: Array<{ text?: string }>;
    };

    expect(callResult.isError).toBe(true);
    expect(callResult.content[0]?.text).toContain('EXECUTION_FAILED');
  });
});
