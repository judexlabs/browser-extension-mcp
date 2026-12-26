import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bootstrapToolsJson from './bootstrap-tools.json' with { type: 'json' };
import type { McpToolDescriptor } from './wire.ts';

export const TOOLS_CACHE_MAX_BYTES = 262_144;

interface ToolsCacheRecord {
  digest: string;
  extensionVersion?: string;
  tools: McpToolDescriptor[];
}

function compareCodeUnits(left: string, right: string) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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

function createTempCachePath(configDir: string) {
  return path.join(
    configDir,
    `.tools-cache.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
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
      process.stderr.write('[inquest-mcp] Warning: Failed to clean up temporary tools cache.\n');
    }
  }
}

function canonicalizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeJsonValue(item));
  }

  if (!isPlainRecord(value)) {
    return value;
  }

  const sorted: Record<string, unknown> = {};

  for (const key of Object.keys(value).toSorted(compareCodeUnits)) {
    const entry = value[key];

    if (entry !== undefined) {
      sorted[key] = canonicalizeJsonValue(entry);
    }
  }

  return sorted;
}

function normalizeToolDescriptor(raw: unknown): McpToolDescriptor | null {
  if (!isPlainRecord(raw)) {
    return null;
  }

  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    return null;
  }

  if (raw.description !== undefined && typeof raw.description !== 'string') {
    return null;
  }

  if (!isPlainRecord(raw.inputSchema)) {
    return null;
  }

  const descriptor: McpToolDescriptor = {
    name: raw.name,
    inputSchema: structuredClone(raw.inputSchema),
  };

  if (raw.description !== undefined) {
    descriptor.description = raw.description;
  }

  return descriptor;
}

function parseToolsList(rawTools: unknown): McpToolDescriptor[] | null {
  if (!Array.isArray(rawTools)) {
    return null;
  }

  const tools: McpToolDescriptor[] = [];

  for (const item of rawTools) {
    const normalized = normalizeToolDescriptor(item);

    if (normalized === null) {
      return null;
    }

    tools.push(normalized);
  }

  return tools;
}

export function resolveToolsCachePath(homeDir?: string): string {
  return path.join(homeDir ?? os.homedir(), '.inquest', 'tools-cache.json');
}

export function computeToolsDigest(tools: readonly McpToolDescriptor[]): string {
  const canonicalTools = [...tools]
    .toSorted((left, right) => compareCodeUnits(left.name, right.name))
    .map((tool) =>
      canonicalizeJsonValue({
        name: tool.name,
        ...(tool.description !== undefined ? { description: tool.description } : {}),
        inputSchema: tool.inputSchema,
      }),
    );

  return crypto.createHash('sha256').update(JSON.stringify(canonicalTools), 'utf8').digest('hex');
}

export function loadToolsCache(homeDir?: string): {
  digest: string;
  tools: McpToolDescriptor[];
  extensionVersion?: string;
} | null {
  const cachePath = resolveToolsCachePath(homeDir);
  let raw: string;

  try {
    raw = fs.readFileSync(cachePath, 'utf8');
  } catch {
    return null;
  }

  if (raw.length === 0 || Buffer.byteLength(raw, 'utf8') > TOOLS_CACHE_MAX_BYTES) {
    return null;
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return null;
  }

  if (!isPlainRecord(parsed)) {
    return null;
  }

  if (typeof parsed.digest !== 'string' || parsed.digest.trim().length === 0) {
    return null;
  }

  if (parsed.extensionVersion !== undefined && typeof parsed.extensionVersion !== 'string') {
    return null;
  }

  const tools = parseToolsList(parsed.tools);

  if (tools === null) {
    return null;
  }

  const result: ToolsCacheRecord = {
    digest: parsed.digest,
    tools,
  };

  if (parsed.extensionVersion !== undefined) {
    result.extensionVersion = parsed.extensionVersion;
  }

  return result;
}

export function saveToolsCacheAtomic(
  payload: { tools: readonly McpToolDescriptor[]; extensionVersion?: string; digest?: string },
  homeDir?: string,
): boolean {
  const normalizedTools = parseToolsList(payload.tools);

  if (normalizedTools === null) {
    return false;
  }

  const digest = payload.digest ?? computeToolsDigest(normalizedTools);
  const record: ToolsCacheRecord = {
    digest,
    ...(payload.extensionVersion !== undefined
      ? { extensionVersion: payload.extensionVersion }
      : {}),
    tools: normalizedTools,
  };

  const serialized = `${JSON.stringify(record, null, 2)}\n`;
  const byteLength = Buffer.byteLength(serialized, 'utf8');

  if (byteLength > TOOLS_CACHE_MAX_BYTES) {
    process.stderr.write(
      `[inquest-mcp] Warning: Skipping write to ~/.inquest/tools-cache.json (${String(byteLength)} bytes exceeds ${String(TOOLS_CACHE_MAX_BYTES)} byte limit).\n`,
    );

    return false;
  }

  const cachePath = resolveToolsCachePath(homeDir);
  const configDir = path.dirname(cachePath);

  ensureConfigDir(configDir);

  const tmpPath = createTempCachePath(configDir);

  try {
    writePrivateFile(tmpPath, serialized);

    fs.renameSync(tmpPath, cachePath);

    return true;
  } catch (error: unknown) {
    removeTempFile(tmpPath);

    throw error;
  }
}

export function loadBootstrapTools(): McpToolDescriptor[] {
  const tools = parseToolsList(bootstrapToolsJson);

  if (tools === null) {
    throw new Error('Bundled bootstrap-tools.json is invalid.');
  }

  return tools;
}
