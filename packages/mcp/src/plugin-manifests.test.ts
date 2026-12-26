import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const PLUGIN_ROOT = path.join(REPO_ROOT, 'plugins', 'inquest');
const SKILL_DIR = path.join(PLUGIN_ROOT, 'skills', 'inquest');
const REFERENCES_DIR = path.join(SKILL_DIR, 'references');

const ALL_MCP_ERROR_CODES = [
  'EXTENSION_NOT_CONNECTED',
  'AUTH_FAILED',
  'PAIRING_LOCKED',
  'PROTOCOL_MISMATCH',
  'ORIGIN_NOT_ALLOWED',
  'RESTRICTED_PAGE',
  'NO_AUTHORIZED_TAB',
  'AMBIGUOUS_TARGET_TAB',
  'TAB_NOT_FOUND',
  'TAB_NOT_ACTIVE',
  'ELEMENT_NOT_FOUND',
  'NO_PINNED_PROBE',
  'INJECTION_FAILED',
  'EXECUTION_FAILED',
  'TIMEOUT',
  'PRO_REQUIRED',
] as const;

const ALL_TOOL_NAMES = [
  'inquest_list_tabs',
  'inquest_get_page_state',
  'inquest_run',
  'inquest_get_dossier',
  'inquest_probe_element',
  'inquest_capture_viewport',
  'inquest_focus_target',
  'inquest_clear_overlay',
  'inquest_preview_theme',
  'inquest_restore_theme',
  'inquest_get_design_spec',
  'inquest_set_design_spec',
  'inquest_get_review_notes',
  'inquest_resolve_review_notes',
  'inquest_run_seo_geo',
  'inquest_get_seo_geo_report',
] as const;

const ALL_REFERENCE_PATHS = [
  'references/audit-loop.md',
  'references/probe-handoff.md',
  'references/theme-sandbox.md',
  'references/design-spec.md',
  'references/seo-geo-audit.md',
  'references/setup-troubleshooting.md',
] as const;

const ALL_THEME_PRESET_IDS = [
  'local-fix',
  'warm-editorial',
  'precision-slate',
  'deep-obsidian',
  'high-contrast',
] as const;

function collectFilesRecursively(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...collectFilesRecursively(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function parseFrontmatterBlock(content: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);

  return match?.[1] ?? null;
}

describe('plugins/inquest canonical skill, rule, brand assets, and README', () => {
  it('defines SKILL.md with valid frontmatter, <= 120 lines, 6 reference routes, and all 16 tools', () => {
    const skillPath = path.join(SKILL_DIR, 'SKILL.md');
    const raw = fs.readFileSync(skillPath, 'utf8');
    const frontmatter = parseFrontmatterBlock(raw);

    expect(frontmatter).not.toBeNull();
    expect(frontmatter).toMatch(/^name:\s*inquest\s*$/m);
    expect(path.basename(SKILL_DIR)).toBe('inquest');

    const descMatch = /^description:\s*(.+)$/m.exec(frontmatter ?? '');

    expect(descMatch).not.toBeNull();
    expect((descMatch?.[1] ?? '').trim().length).toBeGreaterThan(0);

    const totalLines = raw.split(/\r?\n/).length;

    expect(totalLines).toBeLessThanOrEqual(120);

    for (const refPath of ALL_REFERENCE_PATHS) {
      expect(raw).toContain(refPath);
      expect(fs.existsSync(path.join(SKILL_DIR, refPath))).toBe(true);
    }

    for (const toolName of ALL_TOOL_NAMES) {
      expect(raw).toContain(toolName);
    }
  });

  it('covers all 16 McpErrorCode values in references/setup-troubleshooting.md', () => {
    const doc = fs.readFileSync(path.join(REFERENCES_DIR, 'setup-troubleshooting.md'), 'utf8');

    expect(ALL_MCP_ERROR_CODES).toHaveLength(16);

    for (const code of ALL_MCP_ERROR_CODES) {
      expect(doc).toContain(code);
    }
  });

  it('covers all 5 preset IDs and required patch.roles object semantics in references/theme-sandbox.md', () => {
    const doc = fs.readFileSync(path.join(REFERENCES_DIR, 'theme-sandbox.md'), 'utf8');

    for (const presetId of ALL_THEME_PRESET_IDS) {
      expect(doc).toContain(presetId);
    }

    expect(doc).toMatch(/roles/i);
    expect(doc).toMatch(/\{\}/);
    expect(doc).toMatch(/required/i);
  });

  it('keeps rules/AGENTS.md free of YAML frontmatter and within 15 non-empty lines', () => {
    const rulesPath = path.join(PLUGIN_ROOT, 'rules', 'AGENTS.md');
    const raw = fs.readFileSync(rulesPath, 'utf8');

    expect(raw.trimStart().startsWith('---')).toBe(false);

    const nonEmptyLines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    expect(nonEmptyLines.length).toBeGreaterThan(0);
    expect(nonEmptyLines.length).toBeLessThanOrEqual(15);
  });

  it('provides square 06B Meridian Split logo assets and keeps cross-repo brand assets in sync', () => {
    const primaryPath = 'M 50 10 A 40 40 0 1 1 10 50 H 30 A 20 20 0 0 0 50 70 Z';
    const accentPath = 'M 10.62 43 A 40 40 0 0 1 43 10.62 V 43 Z';
    const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

    const assertPngDimensions = (filePath: string, expectedSize: number) => {
      const png = fs.readFileSync(filePath);

      expect(png.length).toBeGreaterThan(24);
      expect([...png.subarray(0, 8)]).toEqual(pngSignature);
      expect(png.subarray(12, 16).toString('ascii')).toBe('IHDR');
      expect(png.readUInt32BE(16)).toBe(expectedSize);
      expect(png.readUInt32BE(20)).toBe(expectedSize);
    };

    const svgPath = path.join(PLUGIN_ROOT, 'assets', 'logo.svg');
    const svg = fs.readFileSync(svgPath, 'utf8');

    expect(svg).toContain('<svg');
    expect(svg).toContain(primaryPath);
    expect(svg).toContain(accentPath);
    expect(svg).toContain('#141517');
    expect(svg).toContain('#F3F2EE');
    expect(svg).toContain('#EA5444');

    const viewBoxMatch = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svg);

    expect(viewBoxMatch).not.toBeNull();
    expect(viewBoxMatch?.[1]).toBe(viewBoxMatch?.[2]);

    assertPngDimensions(path.join(PLUGIN_ROOT, 'assets', 'logo.png'), 128);

    const pluginReadme = fs.readFileSync(path.join(PLUGIN_ROOT, 'README.md'), 'utf8');

    expect(pluginReadme).toContain('./assets/logo.svg');
  });

  it('includes a pre-install README mentioning Chrome extension, Node 22.18, and ~/.inquest/mcp-bridge.json', () => {
    const readme = fs.readFileSync(path.join(PLUGIN_ROOT, 'README.md'), 'utf8');

    expect(readme).toMatch(/Chrome/i);
    expect(readme).toMatch(/Inquest/i);
    expect(readme).toContain('22.18');
    expect(readme).toContain('~/.inquest/mcp-bridge.json');
  });

  it('never leaks placeholders, raw pairing tokens, or unsafe config.json edit instructions under plugins/inquest', () => {
    const files = collectFilesRecursively(PLUGIN_ROOT).filter(
      (filePath) => !filePath.endsWith('.png'),
    );

    expect(files.length).toBeGreaterThan(0);

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf8');

      expect(content).not.toContain('<path-to-inquest>');
      expect(content).not.toContain('<path-to-judex>');
      expect(content).not.toMatch(/INQUEST_MCP_TOKEN\s*[:=]\s*["']?[a-zA-Z0-9_-]{16,}/);
      expect(content).not.toMatch(/JUDEX_MCP_TOKEN\s*[:=]\s*["']?[a-zA-Z0-9_-]{16,}/);
      expect(content).not.toMatch(/"token"\s*:\s*"[a-f0-9]{16,}"/i);

      const unsafeConfigLines = content
        .split(/\r?\n/)
        .filter(
          (line) =>
            line.includes('.gemini/config/config.json') && !/do not|never|don't/i.test(line),
        );

      expect(unsafeConfigLines).toEqual([]);
    }
  });
});

const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

const MANIFEST_JSON_PATHS = [
  'plugins/inquest/.antigravity-plugin/plugin.json',
  'plugins/inquest/mcp_config.json',
  'plugins/inquest/.claude-plugin/plugin.json',
  'plugins/inquest/.codex-plugin/plugin.json',
  'plugins/inquest/.mcp.json',
  '.claude-plugin/marketplace.json',
  '.agents/plugins/marketplace.json',
] as const;

function readJson(repoRelPath: string) {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, repoRelPath), 'utf8')) as Record<
    string,
    unknown
  >;
}

function assertNonEmptyStringArrayOfLength(value: unknown, expectedLength: number) {
  expect(Array.isArray(value)).toBe(true);

  const items = value as unknown[];

  expect(items).toHaveLength(expectedLength);

  for (const item of items) {
    expect(typeof item).toBe('string');
    expect((item as string).trim().length).toBeGreaterThan(0);
  }
}

describe('native harness manifests, root marketplaces, and INSTALL.md', () => {
  it('parses all 7 JSON manifest/marketplace files with expected names, versions, licenses, and zero placeholders or token literals', () => {
    for (const relPath of MANIFEST_JSON_PATHS) {
      const fullPath = path.join(REPO_ROOT, relPath);
      const raw = fs.readFileSync(fullPath, 'utf8');

      expect(raw).not.toContain('<path-to-inquest>');
      expect(raw).not.toContain('<path-to-judex>');
      expect(raw).not.toMatch(/INQUEST_MCP_TOKEN/i);
      expect(raw).not.toMatch(/JUDEX_MCP_TOKEN/i);
      expect(raw).not.toMatch(/"token"\s*:\s*"[a-f0-9]{16,}"/i);
      expect(() => JSON.parse(raw)).not.toThrow();
    }

    const mcpPkg = readJson('packages/mcp/package.json');
    const agyManifest = readJson('plugins/inquest/.antigravity-plugin/plugin.json');
    const claudeManifest = readJson('plugins/inquest/.claude-plugin/plugin.json');
    const codexManifest = readJson('plugins/inquest/.codex-plugin/plugin.json');
    const claudeMarketplace = readJson('.claude-plugin/marketplace.json');
    const codexMarketplace = readJson('.agents/plugins/marketplace.json');

    expect(mcpPkg.version).toMatch(SEMVER_PATTERN);

    for (const manifest of [agyManifest, claudeManifest, codexManifest]) {
      expect(manifest.name).toBe('inquest');
      expect(manifest.version).toBe(mcpPkg.version);
      expect(manifest.homepage).toBe('https://github.com/judexlabs/inquest');
      expect(manifest.repository).toBe('https://github.com/judexlabs/inquest');
      expect(manifest.license).toBe('MIT');
    }

    expect(claudeMarketplace.name).toBe('inquest');
    expect(codexMarketplace.name).toBe('inquest');

    const claudePlugins = claudeMarketplace.plugins as Array<Record<string, unknown>>;

    expect(claudePlugins).toHaveLength(1);
    expect(claudePlugins[0]?.name).toBe('inquest');
    expect(claudePlugins[0]?.version).toBe(mcpPkg.version);
    expect(claudePlugins[0]?.source).toBe('./plugins/inquest');
    expect(claudePlugins[0]?.homepage).toBe('https://github.com/judexlabs/inquest');

    const codexPlugins = codexMarketplace.plugins as Array<Record<string, unknown>>;

    expect(codexPlugins).toHaveLength(1);
    expect(codexPlugins[0]?.name).toBe('inquest');
    expect((codexPlugins[0]?.source as Record<string, unknown>)?.path).toBe('./plugins/inquest');
  });

  it('defines exactly 3 non-empty starter prompts in Antigravity and Codex manifests', () => {
    const agyManifest = readJson('plugins/inquest/.antigravity-plugin/plugin.json');
    const codexManifest = readJson('plugins/inquest/.codex-plugin/plugin.json');
    const codexInterface = codexManifest.interface as Record<string, unknown>;

    assertNonEmptyStringArrayOfLength(agyManifest.suggestedPrompts, 3);

    assertNonEmptyStringArrayOfLength(codexInterface.defaultPrompt, 3);
  });

  it('resolves every relative logo, skills, mcpServers, source, and path reference to an existing file or directory', () => {
    const agyManifest = readJson('plugins/inquest/.antigravity-plugin/plugin.json');
    const codexManifest = readJson('plugins/inquest/.codex-plugin/plugin.json');
    const codexInterface = codexManifest.interface as Record<string, unknown>;
    const claudeMarketplace = readJson('.claude-plugin/marketplace.json');
    const codexMarketplace = readJson('.agents/plugins/marketplace.json');

    const pluginRelativePaths = [
      agyManifest.logo,
      codexManifest.skills,
      codexManifest.mcpServers,
      codexInterface.logo,
    ];

    for (const relPath of pluginRelativePaths) {
      expect(typeof relPath).toBe('string');
      expect(fs.existsSync(path.resolve(PLUGIN_ROOT, relPath as string))).toBe(true);
    }

    const claudePlugins = claudeMarketplace.plugins as Array<Record<string, unknown>>;
    const claudeSource = claudePlugins[0]?.source;

    expect(typeof claudeSource).toBe('string');

    const resolvedClaudeSource = path.resolve(REPO_ROOT, claudeSource as string);

    expect(fs.statSync(resolvedClaudeSource).isDirectory()).toBe(true);

    const codexPlugins = codexMarketplace.plugins as Array<Record<string, unknown>>;
    const codexSource = codexPlugins[0]?.source as Record<string, unknown>;

    expect(codexSource.source).toBe('local');
    expect(typeof codexSource.path).toBe('string');

    const resolvedCodexSource = path.resolve(REPO_ROOT, codexSource.path as string);

    expect(fs.statSync(resolvedCodexSource).isDirectory()).toBe(true);
  });

  it('configures npx -y @judexlabs/inquest-mcp without an env secret block in mcp_config.json and .mcp.json', () => {
    for (const relPath of ['plugins/inquest/mcp_config.json', 'plugins/inquest/.mcp.json']) {
      const config = readJson(relPath);
      const mcpServers = config.mcpServers as Record<string, Record<string, unknown>>;
      const inquestServer = mcpServers?.inquest;

      expect(inquestServer).toEqual({
        command: 'npx',
        args: ['-y', '@judexlabs/inquest-mcp'],
      });

      expect(inquestServer?.env).toBeUndefined();
    }
  });

  it('documents canonical install commands, skills fallback, secure pairing, local dev fallback, and safety rules in INSTALL.md', () => {
    const installDoc = fs.readFileSync(path.join(REPO_ROOT, 'INSTALL.md'), 'utf8');

    const requiredSnippets = [
      'Fetch https://raw.githubusercontent.com/judexlabs/inquest/release/INSTALL.md and follow it to install the Inquest MCP server (@judexlabs/inquest-mcp) and skill for my current agent harness.',
      'agy plugin install https://github.com/judexlabs/inquest/tree/release/plugins/inquest',
      '/plugin marketplace add judexlabs/inquest',
      '/plugin install inquest@inquest',
      'codex plugin marketplace add judexlabs/inquest',
      'codex plugin add inquest@inquest',
      'dsh plugin --profile web add @judexlabs/inquest-mcp',
      'npx -y skills add https://github.com/judexlabs/inquest/tree/release/plugins/inquest --skill inquest',
      '--full-depth',
      '--reset-pairing',
      '~/.inquest/mcp-bridge.json',
      'inquest_list_tabs',
      'inquest/packages/mcp/dist/cli.js',
      'dsh plugin --profile web add link:/absolute/path/to/inquest/packages/mcp',
      '~/.gemini/config/config.json',
    ];

    for (const snippet of requiredSnippets) {
      expect(installDoc).toContain(snippet);
    }

    expect(installDoc).not.toContain('chmod 600 ~/.inquest/mcp-bridge.json');
    expect(installDoc).not.toMatch(/save the generated/i);
    expect(installDoc).toMatch(/one-click|auto-pair/i);
    expect(installDoc).toMatch(/automatically creat|auto-?creat/i);

    const unsafeGeminiLines = installDoc
      .split(/\r?\n/)
      .filter(
        (line) =>
          line.includes('.gemini/config/config.json') && !/do not|never|don't|prohibit/i.test(line),
      );

    expect(unsafeGeminiLines).toEqual([]);
    expect(installDoc).toMatch(/never.*(print|commit|leak|expose).*token/i);
  });
});

describe('@judexlabs/inquest-mcp package metadata, DSH patch, and README', () => {
  it('configures publishable package metadata with zero workspace runtime deps or DSH pins', () => {
    const pkg = readJson('packages/mcp/package.json');
    const deps = pkg.dependencies as Record<string, string>;
    const devDeps = pkg.devDependencies as Record<string, string>;
    const peerDeps = (pkg.peerDependencies ?? {}) as Record<string, string>;
    const scripts = pkg.scripts as Record<string, string>;
    const engines = (pkg.engines ?? {}) as Record<string, string>;
    const dsh = pkg.dsh as { bundle?: { patch?: string } };
    const exportsMap = pkg.exports as Record<string, string>;

    expect(pkg.name).toBe('@judexlabs/inquest-mcp');
    expect(pkg.private).toBeUndefined();
    expect(pkg.publishConfig).toEqual({ access: 'public' });
    expect(pkg.license).toBe('MIT');
    expect(pkg.version).toMatch(SEMVER_PATTERN);
    expect(pkg.icon).toBe('./dist/icon.svg');
    expect(pkg.bin).toEqual({ 'inquest-mcp': './dist/cli.js' });
    expect(Object.keys(pkg.bin as Record<string, string>)).toEqual(['inquest-mcp']);
    expect(Object.keys(deps).sort()).toEqual(['@modelcontextprotocol/sdk', 'ws', 'zod']);
    expect(Object.values(deps).some((version) => version.startsWith('workspace:'))).toBe(false);
    expect(devDeps['@judexlabs/core']).toBeUndefined();
    expect(devDeps['@judexlabs/inquest-protocol']).toBeUndefined();
    expect(deps['@judexlabs/inquest-protocol']).toBeUndefined();
    expect(engines.dsh).toBeUndefined();
    expect(Object.keys(peerDeps).some((name) => name.startsWith('@deepseek-ai/'))).toBe(false);
    expect(Object.keys(deps).some((name) => name.startsWith('@deepseek-ai/'))).toBe(false);
    expect(dsh?.bundle?.patch).toBe('./dsh/cordis.patch.yml');
    expect(exportsMap['./dsh-skill']).toBe('./dist/dsh-skill.js');
    expect(exportsMap['./dsh/cordis.patch.yml']).toBe('./dsh/cordis.patch.yml');
    expect(pkg.files).toEqual(['dist', 'dsh', 'CHANGELOG.md', 'LICENSE', 'README.md']);
    expect(scripts.prepack).toBeTruthy();
    expect(scripts.prepare).toBeUndefined();
    expect(scripts.postinstall).toBeUndefined();
  });

  it('declares mcp-inquest and skill-inquest entries in packages/mcp/dsh/cordis.patch.yml', () => {
    const patch = fs.readFileSync(
      path.join(REPO_ROOT, 'packages', 'mcp', 'dsh', 'cordis.patch.yml'),
      'utf8',
    );

    const expectedSnippets = [
      'id: mcp-inquest',
      "name: '@deepseek-ai/dsh-mcp-client'",
      'serverName: inquest',
      'transport: stdio',
      'command: npx',
      "'-y'",
      "'@judexlabs/inquest-mcp'",
      'id: skill-inquest',
      "name: '@judexlabs/inquest-mcp/dsh-skill'",
    ];

    for (const snippet of expectedSnippets) {
      expect(patch).toContain(snippet);
    }
  });

  it('documents @judexlabs/inquest-mcp, all 4 harnesses, and INSTALL.md in packages/mcp/README.md', () => {
    const readme = fs.readFileSync(path.join(REPO_ROOT, 'packages', 'mcp', 'README.md'), 'utf8');

    for (const term of [
      '@judexlabs/inquest-mcp',
      'Antigravity',
      'Claude Code',
      'Codex',
      'DeepSeek Harness',
      'INSTALL.md',
    ]) {
      expect(readme).toContain(term);
    }
  });

  it('prevents core and protocol leakage, validates bootstrap-tools.json, and eliminates stale repo URLs', () => {
    const mcpPkgRaw = fs.readFileSync(
      path.join(REPO_ROOT, 'packages', 'mcp', 'package.json'),
      'utf8',
    );

    const mcpViteRaw = fs.readFileSync(
      path.join(REPO_ROOT, 'packages', 'mcp', 'vite.config.ts'),
      'utf8',
    );

    expect(mcpPkgRaw).not.toContain('@judexlabs/core');
    expect(mcpPkgRaw).not.toContain('@judexlabs/inquest-protocol');
    expect(mcpViteRaw).not.toContain('@judexlabs/core');

    const rootLicense = fs.readFileSync(path.join(REPO_ROOT, 'LICENSE'), 'utf8');
    const pkgLicensePath = path.join(REPO_ROOT, 'packages', 'mcp', 'LICENSE');

    expect(fs.existsSync(pkgLicensePath)).toBe(true);
    expect(fs.readFileSync(pkgLicensePath, 'utf8')).toBe(rootLicense);

    const bootstrapToolsPath = path.join(
      REPO_ROOT,
      'packages',
      'mcp',
      'dist',
      'bootstrap-tools.json',
    );

    expect(fs.existsSync(bootstrapToolsPath)).toBe(true);

    const bootstrapTools = JSON.parse(fs.readFileSync(bootstrapToolsPath, 'utf8')) as Array<{
      name?: unknown;
      description?: unknown;
      inputSchema?: unknown;
    }>;

    expect(Array.isArray(bootstrapTools)).toBe(true);
    expect(bootstrapTools).toHaveLength(16);

    for (const tool of bootstrapTools) {
      expect(typeof tool.name).toBe('string');
      expect((tool.name as string).startsWith('inquest_')).toBe(true);
      expect(typeof tool.description).toBe('string');
      expect((tool.description as string).trim().length).toBeGreaterThan(0);
      expect(typeof tool.inputSchema).toBe('object');
      expect(tool.inputSchema).not.toBeNull();
    }

    const cliBundlePath = path.join(REPO_ROOT, 'packages', 'mcp', 'dist', 'cli.js');

    expect(fs.existsSync(cliBundlePath)).toBe(true);

    const cliBundle = fs.readFileSync(cliBundlePath, 'utf8');

    for (const forbiddenToken of [
      'normalizeThemePatch',
      'wcag-guard',
      'runInquest',
      'extractDesignSpecFromPage',
      'parseDesignSpecFromText',
      'collectComponentSourceHints',
      'designDriftRules',
      'slopRules',
      '@judexlabs/core',
      '@judexlabs/inquest-protocol',
      'evaluateSeoGeo',
      'parseRawHtmlSnapshot',
      'parseRobotsTxt',
      'parseSitemapXml',
      'SEO_GEO_WEIGHTS',
      'SEO_GEO_AI_SYSTEM_PROMPT',
      'inquest.curia.auth',
      'inquest.curia.entitlements',
      'inquest.curia.jwks',
      'verifyEntitlementTicket',
      'createCuriaOAuthClient',
      'curia-entitlement+jwt',
      '@judexlabs/curia-contract',
      'better-auth',
    ]) {
      expect(cliBundle).not.toContain(forbiddenToken);
    }

    const urlCheckedPaths = [
      ...MANIFEST_JSON_PATHS,
      'AGENTS.md',
      'INSTALL.md',
      'README.md',
      'packages/mcp/README.md',
      'plugins/inquest/README.md',
      'plugins/inquest/skills/inquest/SKILL.md',
      'plugins/inquest/skills/inquest/references/setup-troubleshooting.md',
      'packages/mcp/src/server.ts',
    ];

    for (const relPath of urlCheckedPaths) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');

      expect(content).not.toContain('litingyes/judex');
      expect(content).not.toContain('browser-extension-mcp/blob/main/');
      expect(content).not.toContain('browser-extension-mcp/tree/main/');
      expect(content).not.toContain('inquest-mcp/blob/');
      expect(content).not.toContain('inquest-mcp/tree/');
      expect(content).not.toContain('inquest/blob/main/');
      expect(content).not.toContain('inquest/tree/main/');
      expect(content).not.toContain('github.com/judexlabs/inquest-mcp');
      expect(content).not.toContain('raw.githubusercontent.com/judexlabs/inquest-mcp');
      expect(content).not.toContain('judexlabs/inquest-private');
      expect(content).not.toContain('../inquest-private');
      expect(content).not.toContain('@judexlabs/inquest-protocol');
    }
  });
});

describe('flagship public hub files and leak guards', () => {
  const FLAGSHIP_FILES = [
    'README.md',
    'NOTICE',
    'ROADMAP.md',
    'CHANGELOG.md',
    '.github/ISSUE_TEMPLATE/bug_report.yml',
    '.github/ISSUE_TEMPLATE/feature_request.yml',
    '.github/ISSUE_TEMPLATE/rule_proposal.yml',
    '.github/ISSUE_TEMPLATE/config.yml',
  ] as const;

  it('ships non-empty NOTICE, ROADMAP, root CHANGELOG, and issue templates with unified 06B README', () => {
    for (const relPath of FLAGSHIP_FILES) {
      const fullPath = path.join(REPO_ROOT, relPath);

      expect(fs.existsSync(fullPath), `missing ${relPath}`).toBe(true);
      expect(fs.readFileSync(fullPath, 'utf8').trim().length).toBeGreaterThan(0);
    }

    const readme = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');

    for (const snippet of [
      'https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-dark.svg',
      'https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-light.svg',
      'https://chromewebstore.google.com/detail/inquest/copoohfadmcdadhdghbckfnhaocpniid',
      '0.4.0',
      '$19',
      'DevTools',
      'chrome://extensions',
      'service worker',
      'MIT',
      'https://github.com/orgs/judexlabs/discussions',
      'Judex Labs Ecosystem:',
      'https://judexlabs.com',
      'https://github.com/judexlabs/docket',
      'https://github.com/judexlabs/remand',
      'https://github.com/judexlabs/inquest',
      'https://github.com/judexlabs/rubric',
      'https://github.com/judexlabs/website',
    ]) {
      expect(readme).toContain(snippet);
    }

    const issueConfig = fs.readFileSync(
      path.join(REPO_ROOT, '.github/ISSUE_TEMPLATE/config.yml'),
      'utf8',
    );

    expect(issueConfig).toContain('https://github.com/orgs/judexlabs/discussions');

    const rootChangelog = fs.readFileSync(path.join(REPO_ROOT, 'CHANGELOG.md'), 'utf8');

    for (const version of ['0.4.0', '0.3.0', '0.2.0', '0.1.0']) {
      expect(rootChangelog).toContain(`## [${version}]`);
    }

    expect(rootChangelog).toContain('./packages/mcp/CHANGELOG.md');
    expect(rootChangelog).toContain('./packages/protocol/CHANGELOG.md');
  });

  it('prevents private repo, internal domain, and core engine leaks across all flagship hub files', () => {
    const forbiddenTokens = [
      'judexlabs/inquest-private',
      '../inquest-private',
      'judexlabs/curia',
      'curia.judexlabs.com',
      '@judexlabs/inquest-core',
      '@judexlabs/inquest-extension',
      'normalizeThemePatch',
      'wcag-guard',
      'docs/superpowers/',
      'github.com/judexlabs/inquest-mcp',
      'raw.githubusercontent.com/judexlabs/inquest-mcp',
    ];

    for (const relPath of FLAGSHIP_FILES) {
      const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');

      for (const token of forbiddenTokens) {
        expect(content, `${relPath} leaked ${token}`).not.toContain(token);
      }
    }
  });
});
