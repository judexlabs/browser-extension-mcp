import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { canonicalizeJson } from './canonical.ts';

const REPO_SLUG = 'judexlabs/inquest-mcp';

const MCP_CHANGELOG_URL =
  'https://github.com/judexlabs/inquest-mcp/blob/release/packages/mcp/CHANGELOG.md';

const PROTOCOL_CHANGELOG_URL =
  'https://github.com/judexlabs/inquest-mcp/blob/release/packages/protocol/CHANGELOG.md';

const UNIVERSAL_INSTALL_URL =
  'https://raw.githubusercontent.com/judexlabs/inquest-mcp/release/INSTALL.md';

const FALLBACK_INSTALL_URL =
  'https://github.com/judexlabs/inquest-mcp/blob/release/INSTALL.md#4-pre-release--local-checkout-fallback-contributors';

const TYPE_EXPORT_RE =
  /^export\s+(?:declare\s+)?(?:type|interface|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm;

interface PackageManifestJson {
  name: string;
  version: string;
}

interface ManifestStandardRef {
  source: string;
  code?: string;
  title: string;
  url: string;
}

interface ManifestRuleEntry {
  id: string;
  group: string;
  category: string;
  defaultSeverity: string;
  scope: string;
  standards: readonly ManifestStandardRef[];
}

interface ManifestSeoGeoCheckEntry {
  id: string;
  dimension: string;
  targets: readonly string[];
  requiresNetwork: boolean;
  standards: readonly ManifestStandardRef[];
}

interface ManifestMcpToolEntry {
  name: string;
  description: string;
  inputKeys: string[];
}

interface ProtocolModuleExports {
  MCP_BRIDGE_PROTOCOL_VERSION: number;
  DEFAULT_MCP_BRIDGE_PORT: number;
  MCP_WS_CLOSE_AUTH_FAILED: number;
  MCP_WS_CLOSE_PAIRING_LOCKED: number;
  MCP_CAPABILITIES: readonly string[];
  MCP_ERROR_CODES: readonly string[];
  ALL_RULE_GROUPS: readonly string[];
  RULE_CATALOG: readonly ManifestRuleEntry[];
  SEO_GEO_CHECK_CATALOG: readonly ManifestSeoGeoCheckEntry[];
}

interface ToolsModuleExports {
  registerInquestTools: (
    server: {
      registerTool: (name: string, meta: { description?: string; inputSchema?: unknown }) => void;
    },
    transport: {
      invoke: () => Promise<{ ok: false; error: { code: 'EXECUTION_FAILED'; message: string } }>;
    },
  ) => void;
}

export interface InquestMcpManifestV1 {
  schemaVersion: 1;
  sourceId: 'inquest-mcp';
  productId: 'inquest';
  repo: 'judexlabs/inquest-mcp';
  tag: string;
  releaseUrl: string;
  changelogUrl: string;
  artifacts: {
    protocol: {
      name: string;
      version: string;
      registry: 'npm';
    };
    mcp: {
      name: string;
      version: string;
      registry: 'npm';
      status: 'published';
    };
  };
  protocol: {
    bridgeProtocolVersion: number;
    defaultBridgePort: number;
    wsCloseCodes: {
      authFailed: number;
      pairingLocked: number;
    };
    capabilities: string[];
    errorCodes: string[];
    runtimeExports: string[];
    typeExports: string[];
  };
  ruleGroups: string[];
  rules: ManifestRuleEntry[];
  seoGeoChecks: ManifestSeoGeoCheckEntry[];
  mcpTools: ManifestMcpToolEntry[];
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

function extractTypeExports(dtsContent: string) {
  const names = new Set<string>();

  for (const match of dtsContent.matchAll(TYPE_EXPORT_RE)) {
    const symbolName = match[1];

    if (symbolName !== undefined) {
      names.add(symbolName);
    }
  }

  return [...names].sort();
}

function extractInputKeys(inputSchema: unknown) {
  if (typeof inputSchema !== 'object' || inputSchema === null) {
    return [];
  }

  const candidate = inputSchema as { shape?: unknown };

  if (typeof candidate.shape === 'object' && candidate.shape !== null) {
    return Object.keys(candidate.shape as Record<string, unknown>).sort();
  }

  return Object.keys(inputSchema as Record<string, unknown>).sort();
}

function cloneJsonArray<T>(items: readonly T[]) {
  return JSON.parse(JSON.stringify(items)) as T[];
}

function validateProtocolModule(raw: unknown): ProtocolModuleExports {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Built @judexlabs/inquest-protocol module did not export an object.');
  }

  const mod = raw as Record<string, unknown>;
  const requiredKeys = [
    'MCP_BRIDGE_PROTOCOL_VERSION',
    'DEFAULT_MCP_BRIDGE_PORT',
    'MCP_WS_CLOSE_AUTH_FAILED',
    'MCP_WS_CLOSE_PAIRING_LOCKED',
    'MCP_CAPABILITIES',
    'MCP_ERROR_CODES',
    'ALL_RULE_GROUPS',
    'RULE_CATALOG',
    'SEO_GEO_CHECK_CATALOG',
  ];

  for (const key of requiredKeys) {
    if (!(key in mod) || mod[key] === undefined) {
      throw new Error(
        `Built @judexlabs/inquest-protocol is missing required export "${key}". Run "pnpm build" first.`,
      );
    }
  }

  return {
    MCP_BRIDGE_PROTOCOL_VERSION: mod.MCP_BRIDGE_PROTOCOL_VERSION as number,
    DEFAULT_MCP_BRIDGE_PORT: mod.DEFAULT_MCP_BRIDGE_PORT as number,
    MCP_WS_CLOSE_AUTH_FAILED: mod.MCP_WS_CLOSE_AUTH_FAILED as number,
    MCP_WS_CLOSE_PAIRING_LOCKED: mod.MCP_WS_CLOSE_PAIRING_LOCKED as number,
    MCP_CAPABILITIES: mod.MCP_CAPABILITIES as readonly string[],
    MCP_ERROR_CODES: mod.MCP_ERROR_CODES as readonly string[],
    ALL_RULE_GROUPS: mod.ALL_RULE_GROUPS as readonly string[],
    RULE_CATALOG: mod.RULE_CATALOG as readonly ManifestRuleEntry[],
    SEO_GEO_CHECK_CATALOG: mod.SEO_GEO_CHECK_CATALOG as readonly ManifestSeoGeoCheckEntry[],
  };
}

export async function buildInquestMcpManifest(options: { repoRoot: string; tag?: string }) {
  const { repoRoot } = options;
  const protocolPkg = readPackageJson(repoRoot, 'packages/protocol/package.json');
  const mcpPkg = readPackageJson(repoRoot, 'packages/mcp/package.json');
  const protocolDistJs = path.join(repoRoot, 'packages/protocol/dist/index.js');
  const protocolDistDts = path.join(repoRoot, 'packages/protocol/dist/index.d.ts');
  const mcpToolsPath = path.join(repoRoot, 'packages/mcp/src/tools.ts');

  assertFileExists(protocolDistJs, 'Run "pnpm build" before generating the manifest.');

  assertFileExists(protocolDistDts, 'Run "pnpm build" before generating the manifest.');

  assertFileExists(mcpToolsPath, 'Expected packages/mcp/src/tools.ts to exist.');

  const rawProtocol: unknown = await import(pathToFileURL(protocolDistJs).href);

  const protocol = validateProtocolModule(rawProtocol);
  const dtsContent = fs.readFileSync(protocolDistDts, 'utf8');
  const runtimeExports = Object.keys(rawProtocol as Record<string, unknown>).sort();
  const typeExports = extractTypeExports(dtsContent);

  const toolsMod = (await import(pathToFileURL(mcpToolsPath).href)) as Partial<ToolsModuleExports>;

  if (typeof toolsMod.registerInquestTools !== 'function') {
    throw new Error('packages/mcp/src/tools.ts does not export registerInquestTools.');
  }

  const mcpTools: ManifestMcpToolEntry[] = [];

  toolsMod.registerInquestTools(
    {
      registerTool(name, meta) {
        mcpTools.push({
          name,
          description: meta.description ?? '',
          inputKeys: extractInputKeys(meta.inputSchema),
        });
      },
    },
    {
      invoke: async () => ({
        ok: false,
        error: { code: 'EXECUTION_FAILED', message: 'Manifest stub transport.' },
      }),
    },
  );

  mcpTools.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const tag = options.tag ?? `${mcpPkg.name}@${mcpPkg.version}`;

  const changelogUrl = tag.startsWith('@judexlabs/inquest-protocol@')
    ? PROTOCOL_CHANGELOG_URL
    : MCP_CHANGELOG_URL;

  return {
    schemaVersion: 1,
    sourceId: 'inquest-mcp',
    productId: 'inquest',
    repo: REPO_SLUG,
    tag,
    releaseUrl: `https://github.com/${REPO_SLUG}/releases/tag/${tag}`,
    changelogUrl,
    artifacts: {
      protocol: {
        name: protocolPkg.name,
        version: protocolPkg.version,
        registry: 'npm',
      },
      mcp: {
        name: mcpPkg.name,
        version: mcpPkg.version,
        registry: 'npm',
        status: 'published',
      },
    },
    protocol: {
      bridgeProtocolVersion: protocol.MCP_BRIDGE_PROTOCOL_VERSION,
      defaultBridgePort: protocol.DEFAULT_MCP_BRIDGE_PORT,
      wsCloseCodes: {
        authFailed: protocol.MCP_WS_CLOSE_AUTH_FAILED,
        pairingLocked: protocol.MCP_WS_CLOSE_PAIRING_LOCKED,
      },
      capabilities: cloneJsonArray(protocol.MCP_CAPABILITIES),
      errorCodes: cloneJsonArray(protocol.MCP_ERROR_CODES),
      runtimeExports,
      typeExports,
    },
    ruleGroups: cloneJsonArray(protocol.ALL_RULE_GROUPS),
    rules: cloneJsonArray(protocol.RULE_CATALOG),
    seoGeoChecks: cloneJsonArray(protocol.SEO_GEO_CHECK_CATALOG),
    mcpTools,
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
