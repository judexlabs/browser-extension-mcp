import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import mcpPackageJson from '../package.json' with { type: 'json' };

const CLI_PATH = path.resolve(import.meta.dirname, '..', 'dist', 'cli.js');
const FAKE_TOKEN = 'test-fake-token-never-print-this-987654';

interface CliSessionResult {
  initResponse: Record<string, unknown>;
  listResponse: Record<string, unknown>;
  toolCallResponse: Record<string, unknown> | null;
  stdoutLines: string[];
  stderrText: string;
  exitCode: number | null;
}

const tempDirs: string[] = [];
let fakeTokenSession: CliSessionResult;
let emptyTokenSession: CliSessionResult;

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
      clientInfo: { name: 'judex-cli-test', version: '0.1.0' },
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
      params: { name: 'judex_list_tabs', arguments: {} },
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

beforeAll(async () => {
  const fakeHome = await fs.mkdtemp(path.join(os.tmpdir(), 'judex-cli-fake-'));

  const emptyHome = await fs.mkdtemp(path.join(os.tmpdir(), 'judex-cli-empty-'));

  tempDirs.push(fakeHome, emptyHome);

  const [fakePort, emptyPort] = await Promise.all([getFreePort(), getFreePort()]);

  [fakeTokenSession, emptyTokenSession] = await Promise.all([
    runCliSession({
      env: {
        ...process.env,
        HOME: fakeHome,
        JUDEX_MCP_PORT: String(fakePort),
        JUDEX_MCP_TOKEN: FAKE_TOKEN,
      },
    }),
    runCliSession({
      env: {
        ...process.env,
        HOME: emptyHome,
        JUDEX_MCP_PORT: String(emptyPort),
        JUDEX_MCP_TOKEN: '',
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

describe('judex-mcp CLI bundle', () => {
  it('outputs an executable ESM bundle starting with #!/usr/bin/env node', async () => {
    const stat = await fs.stat(CLI_PATH);

    const content = await fs.readFile(CLI_PATH, 'utf8');

    expect(content.startsWith('#!/usr/bin/env node')).toBe(true);
    expect((stat.mode & 0o111) !== 0).toBe(true);
  });

  it('serves initialize and tools/list over stdio with valid JSON-RPC only (fake token)', () => {
    expect(fakeTokenSession.exitCode).toBe(0);
    expect(fakeTokenSession.stdoutLines.length).toBeGreaterThanOrEqual(2);

    for (const line of fakeTokenSession.stdoutLines) {
      expect(() => JSON.parse(line)).not.toThrow();
    }

    const listResult = fakeTokenSession.listResponse.result as { tools: Array<{ name: string }> };

    expect(listResult.tools.map((tool) => tool.name).sort()).toEqual([
      'judex_capture_viewport',
      'judex_clear_overlay',
      'judex_focus_target',
      'judex_get_dossier',
      'judex_get_page_state',
      'judex_list_tabs',
      'judex_preview_theme',
      'judex_probe_element',
      'judex_restore_theme',
      'judex_run_inquest',
    ]);

    expect(fakeTokenSession.stdoutLines.join('\n')).not.toContain(FAKE_TOKEN);
    expect(fakeTokenSession.stderrText).not.toContain(FAKE_TOKEN);

    const initResult = fakeTokenSession.initResponse.result as {
      instructions?: unknown;
      serverInfo?: {
        name?: string;
        version?: string;
        title?: unknown;
        icons?: Array<{ src?: unknown; mimeType?: unknown; sizes?: unknown }>;
      };
    };

    expect(initResult.serverInfo?.name).toBe('judex');
    expect(initResult.serverInfo?.version).toBe(mcpPackageJson.version);
    expect(initResult.serverInfo?.title).toBe('Judex');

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
    expect(instructions).toContain('judex_run_inquest');
    expect(instructions).toContain('showOverlay');
  });

  it('starts cleanly with empty token, returns AUTH_FAILED on tool call, and exits on stdin EOF', () => {
    expect(emptyTokenSession.exitCode).toBe(0);

    for (const line of emptyTokenSession.stdoutLines) {
      expect(() => JSON.parse(line)).not.toThrow();
    }

    const callResult = emptyTokenSession.toolCallResponse?.result as {
      isError?: boolean;
      content: Array<{ text?: string }>;
    };

    expect(callResult.isError).toBe(true);
    expect(callResult.content[0]?.text).toContain('AUTH_FAILED');
  });
});
