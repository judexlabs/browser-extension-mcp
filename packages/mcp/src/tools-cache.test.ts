import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import {
  TOOLS_CACHE_MAX_BYTES,
  computeToolsDigest,
  loadBootstrapTools,
  loadToolsCache,
  resolveToolsCachePath,
  saveToolsCacheAtomic,
} from './tools-cache.ts';
import type { McpToolDescriptor } from './wire.ts';

const tempDirs: string[] = [];

function createTempHome() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'inquest-tools-cache-test-'));

  tempDirs.push(dir);

  return dir;
}

function getFileMode(targetPath: string) {
  return fs.statSync(targetPath).mode & 0o777;
}

function captureStderr<T>(run: () => T) {
  const chunks: string[] = [];
  const originalWrite = process.stderr.write.bind(process.stderr);

  process.stderr.write = ((chunk: string | Uint8Array) => {
    chunks.push(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));

    return true;
  }) as typeof process.stderr.write;

  try {
    const result = run();

    return { result, stderr: chunks.join('') };
  } finally {
    process.stderr.write = originalWrite;
  }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();

    if (dir !== undefined) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('tools-cache', () => {
  it('resolves ~/.inquest/tools-cache.json relative to the supplied homeDir', () => {
    const tmpHome = createTempHome();

    expect(resolveToolsCachePath(tmpHome)).toBe(path.join(tmpHome, '.inquest', 'tools-cache.json'));
  });

  it('computes identical SHA-256 digests regardless of tool order or nested key order', () => {
    const toolsA: McpToolDescriptor[] = [
      {
        name: 'beta_tool',
        description: 'Second',
        inputSchema: {
          type: 'object',
          properties: {
            z: { type: 'string', description: 'z field' },
            a: { type: 'number', minimum: 0 },
          },
          required: ['z', 'a'],
        },
      },
      {
        name: 'alpha_tool',
        description: 'First',
        inputSchema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            flag: { type: 'boolean' },
          },
        },
      },
    ];

    const toolsB: McpToolDescriptor[] = [
      {
        description: 'First',
        inputSchema: {
          properties: {
            flag: { type: 'boolean' },
          },
          additionalProperties: false,
          type: 'object',
        },
        name: 'alpha_tool',
      },
      {
        inputSchema: {
          required: ['z', 'a'],
          properties: {
            a: { minimum: 0, type: 'number' },
            z: { description: 'z field', type: 'string' },
          },
          type: 'object',
        },
        name: 'beta_tool',
        description: 'Second',
      },
    ];

    const digestA = computeToolsDigest(toolsA);
    const digestB = computeToolsDigest(toolsB);

    expect(digestA).toMatch(/^[0-9a-f]{64}$/);
    expect(digestB).toBe(digestA);
  });

  it('saves atomically with 0o600 permissions on POSIX and loads back cleanly', () => {
    const tmpHome = createTempHome();
    const tools: McpToolDescriptor[] = [
      {
        name: 'inquest_run',
        description: 'Run audit',
        inputSchema: { type: 'object', properties: { selector: { type: 'string' } } },
      },
    ];

    const saved = saveToolsCacheAtomic({ tools, extensionVersion: '0.4.0' }, tmpHome);

    expect(saved).toBe(true);

    const cachePath = resolveToolsCachePath(tmpHome);

    expect(fs.existsSync(cachePath)).toBe(true);

    expect(process.platform === 'win32' || getFileMode(cachePath) === 0o600).toBe(true);

    const loaded = loadToolsCache(tmpHome);

    expect(loaded).toEqual({
      digest: computeToolsDigest(tools),
      extensionVersion: '0.4.0',
      tools,
    });
  });

  it('rejects payloads exceeding 262_144 bytes with a safe stderr warning and preserves existing cache', () => {
    const tmpHome = createTempHome();
    const initialTools: McpToolDescriptor[] = [
      {
        name: 'inquest_get_page_state',
        description: 'Initial tool',
        inputSchema: { type: 'object', properties: {} },
      },
    ];

    expect(saveToolsCacheAtomic({ tools: initialTools, extensionVersion: '0.3.0' }, tmpHome)).toBe(
      true,
    );

    const cachePath = resolveToolsCachePath(tmpHome);
    const initialRaw = fs.readFileSync(cachePath, 'utf8');

    const oversizedTools: McpToolDescriptor[] = [
      {
        name: 'oversized_tool',
        description: 'x'.repeat(TOOLS_CACHE_MAX_BYTES),
        inputSchema: { type: 'object', properties: {} },
      },
    ];

    const { result: savedOversized, stderr } = captureStderr(() =>
      saveToolsCacheAtomic({ tools: oversizedTools, extensionVersion: '0.4.0' }, tmpHome),
    );

    expect(savedOversized).toBe(false);
    expect(stderr).toContain('~/.inquest/tools-cache.json');
    expect(stderr).not.toContain(tmpHome);
    expect(fs.readFileSync(cachePath, 'utf8')).toBe(initialRaw);

    const loaded = loadToolsCache(tmpHome);

    expect(loaded?.tools).toEqual(initialTools);
    expect(loaded?.extensionVersion).toBe('0.3.0');
  });

  it('returns null without throwing for missing, truncated, corrupt, or malformed cache files', () => {
    const missingHome = createTempHome();

    expect(loadToolsCache(missingHome)).toBeNull();

    const cases = [
      '{"digest":"abc","tools":[{"name":',
      'not valid json',
      '[]',
      JSON.stringify({ digest: 'abc', tools: [{ description: 'missing name', inputSchema: {} }] }),
      JSON.stringify({
        digest: 'abc',
        tools: [{ name: 'bad_schema', inputSchema: 'not-an-object' }],
      }),
      JSON.stringify({
        digest: 'abc',
        tools: [{ name: 'array_schema', inputSchema: [] }],
      }),
      JSON.stringify({
        digest: '',
        tools: [{ name: 'empty_digest', inputSchema: {} }],
      }),
    ];

    for (const rawContent of cases) {
      const tmpHome = createTempHome();
      const cachePath = resolveToolsCachePath(tmpHome);

      fs.mkdirSync(path.dirname(cachePath), { recursive: true, mode: 0o700 });
      fs.writeFileSync(cachePath, rawContent, 'utf8');

      expect(loadToolsCache(tmpHome)).toBeNull();
    }
  });

  it('loadBootstrapTools returns all 16 tools with valid object inputSchemas', () => {
    const tools = loadBootstrapTools();

    expect(tools).toHaveLength(16);

    for (const tool of tools) {
      expect(typeof tool.name).toBe('string');
      expect(tool.name.length).toBeGreaterThan(0);
      expect(typeof tool.inputSchema).toBe('object');
      expect(tool.inputSchema).not.toBeNull();
      expect(Array.isArray(tool.inputSchema)).toBe(false);
    }

    const first = tools[0];

    if (first !== undefined) {
      first.name = 'mutated';
    }

    expect(loadBootstrapTools()[0]?.name).not.toBe('mutated');
  });
});
