import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { canonicalizeJson } from './canonical.ts';

const REPO_SLUG = 'judexlabs/inquest';

const MCP_CHANGELOG_URL =
  'https://github.com/judexlabs/inquest/blob/release/packages/mcp/CHANGELOG.md';

const UNIVERSAL_INSTALL_URL =
  'https://raw.githubusercontent.com/judexlabs/inquest/release/INSTALL.md';

const FALLBACK_INSTALL_URL =
  'https://github.com/judexlabs/inquest/blob/release/INSTALL.md#4-pre-release--local-checkout-fallback-contributors';

interface PackageManifestJson {
  name: string;
  version: string;
}

interface WireModuleExports {
  MCP_BRIDGE_PROTOCOL_VERSION: number;
  DEFAULT_MCP_BRIDGE_PORT: number;
  MCP_WS_CLOSE_AUTH_FAILED: number;
  MCP_WS_CLOSE_PAIRING_LOCKED: number;
  MCP_WS_CLOSE_PROTOCOL_MISMATCH: number;
}

interface ToolsCacheModuleExports {
  TOOLS_CACHE_MAX_BYTES: number;
}

export interface InquestMcpManifestV1 {
  schemaVersion: 1;
  sourceId: 'inquest-mcp';
  productId: 'inquest';
  repo: 'judexlabs/inquest';
  tag: string;
  releaseUrl: string;
  changelogUrl: string;
  artifacts: {
    mcp: {
      name: string;
      version: string;
      registry: 'npm';
      status: 'published';
    };
  };
  relay: {
    bridgeProtocolVersion: number;
    defaultBridgePort: number;
    wsCloseCodes: {
      authFailed: number;
      pairingLocked: number;
      protocolMismatch: number;
    };
    transport: 'jsonrpc-2.0';
    toolsCacheMaxBytes: number;
  };
  install: {
    universalInstallUrl: string;
    fallbackInstallUrl: string;
    pluginPath: 'plugins/inquest';
  };
}

function readPackageJson(repoRoot: string, relPath: string) {
  const fullPath = path.join(repoRoot, relPath);

  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as {
    name?: unknown;
    version?: unknown;
  };

  if (typeof parsed.name !== 'string' || parsed.name.length === 0) {
    throw new Error(`Invalid package name in ${relPath}.`);
  }

  if (typeof parsed.version !== 'string' || parsed.version.length === 0) {
    throw new Error(`Invalid package version in ${relPath}.`);
  }

  return { name: parsed.name, version: parsed.version } satisfies PackageManifestJson;
}

function assertFileExists(filePath: string, hint: string) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required file: ${path.basename(filePath)}. ${hint}`);
  }
}

function readPositiveIntegerExport(mod: Record<string, unknown>, key: string, sourceLabel: string) {
  const value = mod[key];

  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${sourceLabel} is missing a positive integer export "${key}".`);
  }

  return value;
}

function validateWireModule(raw: unknown): WireModuleExports {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('packages/mcp/src/wire.ts did not export an object.');
  }

  const mod = raw as Record<string, unknown>;
  const label = 'packages/mcp/src/wire.ts';

  return {
    MCP_BRIDGE_PROTOCOL_VERSION: readPositiveIntegerExport(
      mod,
      'MCP_BRIDGE_PROTOCOL_VERSION',
      label,
    ),
    DEFAULT_MCP_BRIDGE_PORT: readPositiveIntegerExport(mod, 'DEFAULT_MCP_BRIDGE_PORT', label),
    MCP_WS_CLOSE_AUTH_FAILED: readPositiveIntegerExport(mod, 'MCP_WS_CLOSE_AUTH_FAILED', label),
    MCP_WS_CLOSE_PAIRING_LOCKED: readPositiveIntegerExport(
      mod,
      'MCP_WS_CLOSE_PAIRING_LOCKED',
      label,
    ),
    MCP_WS_CLOSE_PROTOCOL_MISMATCH: readPositiveIntegerExport(
      mod,
      'MCP_WS_CLOSE_PROTOCOL_MISMATCH',
      label,
    ),
  };
}

function validateToolsCacheModule(raw: unknown): ToolsCacheModuleExports {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('packages/mcp/src/tools-cache.ts did not export an object.');
  }

  const mod = raw as Record<string, unknown>;

  return {
    TOOLS_CACHE_MAX_BYTES: readPositiveIntegerExport(
      mod,
      'TOOLS_CACHE_MAX_BYTES',
      'packages/mcp/src/tools-cache.ts',
    ),
  };
}

export async function buildInquestMcpManifest(options: { repoRoot: string; tag?: string }) {
  const { repoRoot } = options;
  const mcpPkg = readPackageJson(repoRoot, 'packages/mcp/package.json');
  const wirePath = path.join(repoRoot, 'packages/mcp/src/wire.ts');
  const toolsCachePath = path.join(repoRoot, 'packages/mcp/src/tools-cache.ts');
  const cliDistPath = path.join(repoRoot, 'packages/mcp/dist/cli.js');
  const dshDistPath = path.join(repoRoot, 'packages/mcp/dist/dsh-skill.js');
  const bootstrapDistPath = path.join(repoRoot, 'packages/mcp/dist/bootstrap-tools.json');

  assertFileExists(wirePath, 'Expected packages/mcp/src/wire.ts to exist.');
  assertFileExists(toolsCachePath, 'Expected packages/mcp/src/tools-cache.ts to exist.');
  assertFileExists(cliDistPath, 'Run "pnpm build" before generating the manifest.');
  assertFileExists(dshDistPath, 'Run "pnpm build" before generating the manifest.');
  assertFileExists(bootstrapDistPath, 'Run "pnpm build" before generating the manifest.');

  const tag = options.tag ?? `${mcpPkg.name}@${mcpPkg.version}`;

  if (!tag.startsWith(`${mcpPkg.name}@`)) {
    throw new Error(`Unsupported release tag "${tag}". Expected "${mcpPkg.name}@<version>".`);
  }

  const rawWire: unknown = await import(pathToFileURL(wirePath).href);
  const rawToolsCache: unknown = await import(pathToFileURL(toolsCachePath).href);

  const wire = validateWireModule(rawWire);
  const toolsCache = validateToolsCacheModule(rawToolsCache);

  return {
    schemaVersion: 1,
    sourceId: 'inquest-mcp',
    productId: 'inquest',
    repo: REPO_SLUG,
    tag,
    releaseUrl: `https://github.com/${REPO_SLUG}/releases/tag/${tag}`,
    changelogUrl: MCP_CHANGELOG_URL,
    artifacts: {
      mcp: {
        name: mcpPkg.name,
        version: mcpPkg.version,
        registry: 'npm',
        status: 'published',
      },
    },
    relay: {
      bridgeProtocolVersion: wire.MCP_BRIDGE_PROTOCOL_VERSION,
      defaultBridgePort: wire.DEFAULT_MCP_BRIDGE_PORT,
      wsCloseCodes: {
        authFailed: wire.MCP_WS_CLOSE_AUTH_FAILED,
        pairingLocked: wire.MCP_WS_CLOSE_PAIRING_LOCKED,
        protocolMismatch: wire.MCP_WS_CLOSE_PROTOCOL_MISMATCH,
      },
      transport: 'jsonrpc-2.0',
      toolsCacheMaxBytes: toolsCache.TOOLS_CACHE_MAX_BYTES,
    },
    install: {
      universalInstallUrl: UNIVERSAL_INSTALL_URL,
      fallbackInstallUrl: FALLBACK_INSTALL_URL,
      pluginPath: 'plugins/inquest',
    },
  } satisfies InquestMcpManifestV1;
}

export async function writeInquestMcpManifest(options: {
  repoRoot: string;
  tag?: string;
  outputPath?: string;
  check?: boolean;
}) {
  const manifest = await buildInquestMcpManifest({
    repoRoot: options.repoRoot,
    tag: options.tag,
  });

  const serialized = canonicalizeJson(manifest);

  if (options.check) {
    if (options.outputPath !== undefined) {
      const targetPath = path.resolve(options.repoRoot, options.outputPath);

      if (!fs.existsSync(targetPath)) {
        throw new Error(`Manifest file missing for --check: ${options.outputPath}`);
      }

      const existing = fs.readFileSync(targetPath, 'utf8');

      if (existing !== serialized) {
        throw new Error(`Manifest drift detected at ${options.outputPath}.`);
      }
    }

    return serialized;
  }

  if (options.outputPath !== undefined) {
    const targetPath = path.resolve(options.repoRoot, options.outputPath);

    fs.mkdirSync(path.dirname(targetPath), { recursive: true });

    fs.writeFileSync(targetPath, serialized, 'utf8');
  }

  return serialized;
}
