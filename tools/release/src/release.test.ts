import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import {
  extractReleaseNotes,
  runRelease,
  verifyReleaseTag,
  type ReleaseOptions,
  type ReleaseResult,
  type VerifyTagResult,
} from './release.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const REAL_CLIFF_BIN = path.join(REPO_ROOT, 'node_modules', '.bin', 'git-cliff');
const REAL_CLIFF_CONFIG = path.join(REPO_ROOT, 'cliff.toml');

const MANIFEST_PATHS = [
  'plugins/judex/.antigravity-plugin/plugin.json',
  'plugins/judex/.claude-plugin/plugin.json',
  'plugins/judex/.codex-plugin/plugin.json',
  '.claude-plugin/marketplace.json',
];

const PROTOCOL_PKG = '@judexlabs/browser-extension-protocol';

const MCP_PKG = '@judexlabs/browser-extension-mcp';
const NOOP_FORMAT = [process.execPath, '-e', ''];
const tempDirs: string[] = [];

function runGit(cwd: string, args: readonly string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function writeJson(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function readJson(filePath: string) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
}

function writeFileRel(cwd: string, relPath: string, content: string) {
  const fullPath = path.join(cwd, relPath);

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });

  fs.writeFileSync(fullPath, content, 'utf8');
}

function commitFile(cwd: string, relPath: string, content: string, message: string) {
  writeFileRel(cwd, relPath, content);

  runGit(cwd, ['add', '--', relPath]);

  runGit(cwd, ['commit', '-m', message]);
}

function releaseQuiet(
  cwd: string,
  targetKey: 'protocol' | 'mcp',
  extra: Partial<ReleaseOptions> = {},
) {
  return runRelease({
    cwd,
    targetKey,
    verify: false,
    cliffBin: REAL_CLIFF_BIN,
    formatCommand: NOOP_FORMAT,
    ...extra,
  });
}

function captureErrorMessage(action: () => unknown) {
  try {
    action();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }

  return null;
}

function readManifestVersions(cwd: string) {
  return MANIFEST_PATHS.map((relPath) => {
    const data = readJson(path.join(cwd, relPath));

    const version =
      relPath === '.claude-plugin/marketplace.json'
        ? (data.plugins as Array<{ version: string }>)[0]?.version
        : data.version;

    return typeof version === 'string' ? version : undefined;
  });
}

function initFixtureRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'judex-release-e2e-'));

  tempDirs.push(dir);

  runGit(dir, ['init', '-b', 'release']);

  runGit(dir, ['config', 'user.name', 'Release Test']);

  runGit(dir, ['config', 'user.email', 'release-test@example.com']);

  fs.copyFileSync(REAL_CLIFF_CONFIG, path.join(dir, 'cliff.toml'));

  const binDir = path.join(dir, 'node_modules', '.bin');

  fs.mkdirSync(binDir, { recursive: true });

  fs.symlinkSync(REAL_CLIFF_BIN, path.join(binDir, 'git-cliff'));

  writeJson(path.join(dir, 'packages/protocol/package.json'), {
    name: PROTOCOL_PKG,
    version: '0.1.0',
    type: 'module',
  });

  writeJson(path.join(dir, 'packages/mcp/package.json'), {
    name: MCP_PKG,
    version: '0.1.0',
    type: 'module',
    devDependencies: { [PROTOCOL_PKG]: 'workspace:*' },
  });

  for (const relPath of MANIFEST_PATHS.slice(0, 3)) {
    writeJson(path.join(dir, relPath), { name: 'judex', version: '0.1.0' });
  }

  writeJson(path.join(dir, '.claude-plugin/marketplace.json'), {
    name: 'judex',
    plugins: [{ name: 'judex', version: '0.1.0' }],
  });

  writeFileRel(dir, 'packages/protocol/src/a.ts', 'export const a = 1;\n');

  writeFileRel(dir, 'packages/mcp/src/index.ts', 'export const m = 1;\n');

  writeFileRel(dir, 'plugins/judex/skills/judex/SKILL.md', '# Judex Skill\n');

  runGit(dir, ['add', '--', '.']);

  runGit(dir, ['commit', '-m', 'feat(protocol): add initial contract']);

  commitFile(dir, 'packages/mcp/src/server.ts', 'export const s = 1;\n', 'feat(mcp): add server');

  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('initial 0.1.0 release and dry-run', () => {
  let dryProtocol: ReleaseResult;
  let dryMcp: ReleaseResult;
  let dryState: { commits: string; tags: string; protoLog: boolean; mcpLog: boolean };
  let protocolRelease: ReleaseResult;
  let mcpRelease: ReleaseResult;
  let protocolChangelog: string;
  let mcpChangelog: string;
  let mcpPackageJson: Record<string, unknown>;
  let tagTypes: string[];
  let latestSubjects: string[];
  let recordedFormatArgs: string[];

  beforeAll(() => {
    const repo = initFixtureRepo();
    const argsFile = path.join(os.tmpdir(), `judex-fmt-${Date.now()}-${Math.random()}.json`);

    const recordFormat = [
      process.execPath,
      '-e',
      'const fs = require("node:fs"); fs.writeFileSync(process.argv[1], JSON.stringify(process.argv.slice(2)));',
      argsFile,
    ];

    dryProtocol = releaseQuiet(repo, 'protocol', { dryRun: true });

    dryMcp = releaseQuiet(repo, 'mcp', { dryRun: true });

    dryState = {
      commits: runGit(repo, ['rev-list', '--count', 'HEAD']).trim(),
      tags: runGit(repo, ['tag', '--list']).trim(),
      protoLog: fs.existsSync(path.join(repo, 'packages/protocol/CHANGELOG.md')),
      mcpLog: fs.existsSync(path.join(repo, 'packages/mcp/CHANGELOG.md')),
    };

    protocolRelease = releaseQuiet(repo, 'protocol');

    mcpRelease = releaseQuiet(repo, 'mcp', { formatCommand: recordFormat });

    recordedFormatArgs = JSON.parse(fs.readFileSync(argsFile, 'utf8')) as string[];

    fs.rmSync(argsFile, { force: true });

    protocolChangelog = fs.readFileSync(path.join(repo, 'packages/protocol/CHANGELOG.md'), 'utf8');

    mcpChangelog = fs.readFileSync(path.join(repo, 'packages/mcp/CHANGELOG.md'), 'utf8');

    mcpPackageJson = readJson(path.join(repo, 'packages/mcp/package.json'));

    tagTypes = [
      runGit(repo, ['cat-file', '-t', protocolRelease.tag]).trim(),
      runGit(repo, ['cat-file', '-t', mcpRelease.tag]).trim(),
    ];

    latestSubjects = runGit(repo, ['log', '-n', '2', '--format=%s']).trim().split('\n');
  });

  it('keeps repository untouched during dry-run', () => {
    expect(dryProtocol.version).toBe('0.1.0');

    expect(dryProtocol.preview).toContain('## [0.1.0]');

    expect(dryMcp.version).toBe('0.1.0');

    expect(dryMcp.preview).toContain('## [0.1.0]');

    expect(dryState).toEqual({ commits: '2', tags: '', protoLog: false, mcpLog: false });
  });

  it('creates initial changelog, commit, and annotated tag while keeping workspace:*', () => {
    expect(protocolRelease.tag).toBe(`${PROTOCOL_PKG}@0.1.0`);

    expect(mcpRelease.tag).toBe(`${MCP_PKG}@0.1.0`);

    expect(protocolChangelog).toContain('## [0.1.0]');

    expect(protocolChangelog).toContain('Add initial contract');

    expect(mcpChangelog).toContain('## [0.1.0]');

    expect(mcpChangelog).toContain('Add server');

    expect(tagTypes).toEqual(['tag', 'tag']);

    expect(latestSubjects).toEqual([
      `chore(release): ${MCP_PKG}@0.1.0`,
      `chore(release): ${PROTOCOL_PKG}@0.1.0`,
    ]);

    expect(mcpPackageJson.devDependencies).toEqual({ [PROTOCOL_PKG]: 'workspace:*' });

    expect(recordedFormatArgs).toEqual([
      'packages/mcp/package.json',
      ...MANIFEST_PATHS,
      'packages/mcp/CHANGELOG.md',
    ]);
  });
});

describe('interleaved multi-package tags, plugin attribution, and manifest sync', () => {
  let protocolRelease: ReleaseResult;
  let mcpRelease: ReleaseResult;
  let protocolChangelog: string;
  let mcpChangelog: string;
  let versions: { protocol: unknown; mcp: unknown; manifests: Array<string | undefined> };

  beforeAll(() => {
    const repo = initFixtureRepo();

    releaseQuiet(repo, 'protocol');

    releaseQuiet(repo, 'mcp');

    commitFile(
      repo,
      'packages/protocol/src/a.ts',
      'export const a = 2;\n',
      'feat(protocol): add streaming payload',
    );

    commitFile(
      repo,
      'plugins/judex/skills/judex/SKILL.md',
      '# Judex Skill v2\n',
      'fix(plugin): clarify inquest prompt',
    );

    protocolRelease = releaseQuiet(repo, 'protocol');

    mcpRelease = releaseQuiet(repo, 'mcp');

    protocolChangelog = fs.readFileSync(path.join(repo, 'packages/protocol/CHANGELOG.md'), 'utf8');

    mcpChangelog = fs.readFileSync(path.join(repo, 'packages/mcp/CHANGELOG.md'), 'utf8');

    versions = {
      protocol: readJson(path.join(repo, 'packages/protocol/package.json')).version,
      mcp: readJson(path.join(repo, 'packages/mcp/package.json')).version,
      manifests: readManifestVersions(repo),
    };
  });

  it('isolates changelog entries and emits compare headings', () => {
    expect(protocolRelease.version).toBe('0.2.0');

    expect(protocolRelease.bundledProtocolReminder).toBe(true);

    expect(protocolChangelog).toContain(
      `## [0.2.0](https://github.com/judexlabs/browser-extension-mcp/compare/${PROTOCOL_PKG}@0.1.0...${PROTOCOL_PKG}@0.2.0) - `,
    );

    expect(protocolChangelog).toContain('Add streaming payload');

    expect(protocolChangelog).not.toContain('Clarify inquest prompt');

    expect(mcpRelease.version).toBe('0.1.1');

    expect(mcpRelease.bundledProtocolReminder).toBe(false);

    expect(mcpChangelog).toContain(
      `## [0.1.1](https://github.com/judexlabs/browser-extension-mcp/compare/${MCP_PKG}@0.1.0...${MCP_PKG}@0.1.1) - `,
    );

    expect(mcpChangelog).toContain('Clarify inquest prompt');

    expect(mcpChangelog).not.toContain('Add streaming payload');
  });

  it('synchronizes all four plugin and marketplace manifests with mcp version', () => {
    expect(versions).toEqual({
      protocol: '0.2.0',
      mcp: '0.1.1',
      manifests: ['0.1.1', '0.1.1', '0.1.1', '0.1.1'],
    });
  });
});

describe('skipped commits, allow-empty, note injection, and chore(deps)', () => {
  let noVisibleError: string | null;
  let missingNoteError: string | null;
  let emptyRelease: ReleaseResult;
  let depsRelease: ReleaseResult;
  let protocolChangelog: string;

  beforeAll(() => {
    const repo = initFixtureRepo();

    releaseQuiet(repo, 'protocol');

    commitFile(
      repo,
      'packages/protocol/src/a.test.ts',
      'export const t = 1;\n',
      'test(protocol): add test',
    );

    noVisibleError = captureErrorMessage(() => releaseQuiet(repo, 'protocol'));

    missingNoteError = captureErrorMessage(() =>
      releaseQuiet(repo, 'protocol', { allowEmpty: true }),
    );

    emptyRelease = releaseQuiet(repo, 'protocol', {
      allowEmpty: true,
      note: 'Repackage for Node 24',
    });

    commitFile(
      repo,
      'packages/protocol/src/deps.ts',
      'export const ws = 8;\n',
      'chore(deps): bump ws',
    );

    depsRelease = releaseQuiet(repo, 'protocol');

    protocolChangelog = fs.readFileSync(path.join(repo, 'packages/protocol/CHANGELOG.md'), 'utf8');
  });

  it('rejects releases with only skipped commits or allow-empty without note', () => {
    expect(noVisibleError).toContain('No visible commits');

    expect(noVisibleError).toContain('test(protocol): add test');

    expect(missingNoteError).toContain('--note');
  });

  it('supports allow-empty with note and promotes chore(deps) to patch under Dependencies', () => {
    expect(emptyRelease.version).toBe('0.1.1');

    expect(protocolChangelog).toContain('## [0.1.1]');

    expect(protocolChangelog).toContain('Repackage for Node 24');

    expect(depsRelease.version).toBe('0.1.2');

    expect(protocolChangelog).toContain('## [0.1.2]');

    expect(protocolChangelog).toContain('### Dependencies');

    expect(protocolChangelog).toContain('Bump ws');
  });
});

describe('with-mcp coordination, prerelease propagation, and duplicate tag guards', () => {
  let stableWithMcp: ReleaseResult;
  let stableMcpChangelog: string;
  let preWithMcp: ReleaseResult;
  let preMcpChangelog: string;
  let preMcpManifests: Array<string | undefined>;
  let duplicateError: string | null;
  let statusAfterDuplicate: string;
  let wrongBranchError: string | null;
  let verifyFailError: string | null;
  let tagsAfterVerifyFail: string[];

  beforeAll(() => {
    const repo = initFixtureRepo();

    releaseQuiet(repo, 'protocol');

    releaseQuiet(repo, 'mcp');

    commitFile(
      repo,
      'packages/protocol/src/a.ts',
      'export const a = 2;\n',
      'feat(protocol): add rule metadata',
    );

    stableWithMcp = releaseQuiet(repo, 'protocol', { withMcp: true });

    stableMcpChangelog = fs.readFileSync(path.join(repo, 'packages/mcp/CHANGELOG.md'), 'utf8');

    commitFile(
      repo,
      'packages/protocol/src/a.ts',
      'export const a = 3;\n',
      'feat(protocol): add draft preview field',
    );

    commitFile(
      repo,
      'packages/mcp/src/server.ts',
      'export const s = 2;\n',
      'feat(mcp): expose draft preview tool',
    );

    preWithMcp = releaseQuiet(repo, 'protocol', {
      bumpOrVersion: 'preminor',
      preid: 'rc',
      withMcp: true,
    });

    preMcpChangelog = fs.readFileSync(path.join(repo, 'packages/mcp/CHANGELOG.md'), 'utf8');

    preMcpManifests = readManifestVersions(repo);

    duplicateError = captureErrorMessage(() =>
      releaseQuiet(repo, 'protocol', { bumpOrVersion: '0.2.0' }),
    );

    statusAfterDuplicate = runGit(repo, ['status', '--porcelain']).trim();

    runGit(repo, ['checkout', '-b', 'feat/branch-guard']);

    wrongBranchError = captureErrorMessage(() =>
      releaseQuiet(repo, 'protocol', { bumpOrVersion: '0.4.0' }),
    );

    runGit(repo, ['checkout', 'release']);

    commitFile(
      repo,
      'packages/protocol/src/b.ts',
      'export const b = 1;\n',
      'fix(protocol): tighten guard',
    );

    verifyFailError = captureErrorMessage(() =>
      releaseQuiet(repo, 'protocol', {
        verify: true,
        verifyCommands: [[process.execPath, '-e', 'process.exit(1)']],
      }),
    );

    tagsAfterVerifyFail = runGit(repo, ['tag', '--list']).trim().split('\n');
  });

  it('releases mcp alongside stable protocol with bundled dependency note', () => {
    expect(stableWithMcp.version).toBe('0.2.0');

    expect(stableWithMcp.bundledProtocolReminder).toBe(false);

    expect(stableWithMcp.linkedMcp?.tag).toBe(`${MCP_PKG}@0.1.1`);

    expect(stableMcpChangelog).toContain(`Updated bundled ${PROTOCOL_PKG} to 0.2.0`);
  });

  it('propagates prerelease channel to linked mcp release', () => {
    expect(preWithMcp.version).toBe('0.3.0-rc.0');

    expect(preWithMcp.linkedMcp?.tag).toBe(`${MCP_PKG}@0.2.0-rc.0`);

    expect(preMcpChangelog).toContain('## [0.2.0-rc.0]');

    expect(preMcpChangelog).toContain(`Updated bundled ${PROTOCOL_PKG} to 0.3.0-rc.0`);

    expect(preMcpManifests).toEqual(['0.2.0-rc.0', '0.2.0-rc.0', '0.2.0-rc.0', '0.2.0-rc.0']);
  });

  it('blocks duplicate tags, non-release branches, and failed verification gates', () => {
    expect(duplicateError).toContain('already exists');

    expect(statusAfterDuplicate).toBe('');

    expect(wrongBranchError).toContain('release');

    expect(verifyFailError).toContain('Verification command failed');

    expect(tagsAfterVerifyFail).not.toContain(`${PROTOCOL_PKG}@0.3.0`);
  });
});

describe('verifyReleaseTag and extractReleaseNotes', () => {
  let mcpVerified: VerifyTagResult;
  let protocolVerified: VerifyTagResult;
  let prereleaseVerified: VerifyTagResult;
  let githubOutputContent: string;
  let errors: { manifest: string | null; pkg: string | null; missingSection: string | null };
  let extractedNotes: string;
  let extractedFileNotes: string;

  beforeAll(() => {
    const repo = initFixtureRepo();
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'judex-release-out-'));

    tempDirs.push(outDir);

    releaseQuiet(repo, 'protocol');

    releaseQuiet(repo, 'mcp');

    const ghOutputPath = path.join(outDir, 'github-output.txt');

    mcpVerified = verifyReleaseTag(repo, `${MCP_PKG}@0.1.0`, ghOutputPath);

    protocolVerified = verifyReleaseTag(repo, `${PROTOCOL_PKG}@0.1.0`);

    githubOutputContent = fs.readFileSync(ghOutputPath, 'utf8');

    const mcpChangelogPath = path.join(repo, 'packages/mcp/CHANGELOG.md');
    const originalChangelog = fs.readFileSync(mcpChangelogPath, 'utf8');

    fs.writeFileSync(
      mcpChangelogPath,
      originalChangelog.replace('Add server', 'Add polished MCP server'),
      'utf8',
    );

    const notesPath = path.join(outDir, 'release-notes.md');

    extractedNotes = extractReleaseNotes(repo, `${MCP_PKG}@0.1.0`, notesPath);

    extractedFileNotes = fs.readFileSync(notesPath, 'utf8');

    const manifestPath = path.join(repo, 'plugins/judex/.claude-plugin/plugin.json');
    const originalManifest = fs.readFileSync(manifestPath, 'utf8');

    writeJson(manifestPath, { name: 'judex', version: '9.9.9' });

    const manifestError = captureErrorMessage(() => verifyReleaseTag(repo, `${MCP_PKG}@0.1.0`));

    fs.writeFileSync(manifestPath, originalManifest, 'utf8');

    const mcpPkgPath = path.join(repo, 'packages/mcp/package.json');
    const originalMcpPkg = fs.readFileSync(mcpPkgPath, 'utf8');

    writeJson(mcpPkgPath, { name: MCP_PKG, version: '0.9.9', type: 'module' });

    const pkgError = captureErrorMessage(() => verifyReleaseTag(repo, `${MCP_PKG}@0.1.0`));

    fs.writeFileSync(mcpPkgPath, originalMcpPkg, 'utf8');

    fs.writeFileSync(mcpChangelogPath, '# Changelog\n\nEmpty.\n', 'utf8');

    const missingSectionError = captureErrorMessage(() =>
      verifyReleaseTag(repo, `${MCP_PKG}@0.1.0`),
    );

    fs.writeFileSync(mcpChangelogPath, originalChangelog, 'utf8');

    errors = { manifest: manifestError, pkg: pkgError, missingSection: missingSectionError };

    commitFile(repo, 'packages/mcp/src/server.ts', 'export const s = 3;\n', 'feat(mcp): add beta');

    releaseQuiet(repo, 'mcp', { bumpOrVersion: 'preminor', preid: 'rc' });

    prereleaseVerified = verifyReleaseTag(repo, `${MCP_PKG}@0.2.0-rc.0`);
  });

  it('verifies valid tags and writes github outputs', () => {
    expect(mcpVerified).toEqual({
      packageName: MCP_PKG,
      packageDir: 'packages/mcp',
      version: '0.1.0',
      isPrerelease: false,
      distTag: 'latest',
      isLatestRelease: true,
    });

    expect(protocolVerified.isLatestRelease).toBe(false);

    expect(prereleaseVerified).toEqual({
      packageName: MCP_PKG,
      packageDir: 'packages/mcp',
      version: '0.2.0-rc.0',
      isPrerelease: true,
      distTag: 'rc',
      isLatestRelease: false,
    });

    expect(githubOutputContent).toBe(
      [
        `package_name=${MCP_PKG}`,
        'version=0.1.0',
        'is_prerelease=false',
        'dist_tag=latest',
        'is_latest_release=true',
      ].join('\n') + '\n',
    );
  });

  it('rejects manifest drift, package.json mismatch, and missing changelog sections', () => {
    expect(errors.manifest).toContain('plugin.json');

    expect(errors.pkg).toContain('package.json');

    expect(errors.missingSection).toContain('0.1.0');
  });

  it('extracts manually edited changelog notes verbatim', () => {
    expect(extractedNotes).toContain('Add polished MCP server');

    expect(extractedFileNotes).toBe(`${extractedNotes}\n`);
  });
});

function collectModuleSpecifiers(source: string) {
  const specifiers: string[] = [];
  const fromPattern = /^(?:import|export)\b[^;]*?\bfrom\s+['"]([^'"]+)['"]/gm;
  const sideEffectPattern = /^import\s+['"]([^'"]+)['"]/gm;

  for (const match of source.matchAll(fromPattern)) {
    const specifier = match[1];

    if (specifier !== undefined) {
      specifiers.push(specifier);
    }
  }

  for (const match of source.matchAll(sideEffectPattern)) {
    const specifier = match[1];

    if (specifier !== undefined) {
      specifiers.push(specifier);
    }
  }

  return specifiers;
}

describe('GitHub Actions workflows and standalone CLI runtime', () => {
  const ciWorkflowPath = path.join(REPO_ROOT, '.github/workflows/ci.yml');
  const releaseWorkflowPath = path.join(REPO_ROOT, '.github/workflows/release.yml');
  const releaseSrcDir = path.join(REPO_ROOT, 'tools/release/src');

  it('defines ci.yml and release.yml with pinned Node 24 and pnpm v12 actions', () => {
    expect(fs.existsSync(ciWorkflowPath)).toBe(true);

    expect(fs.existsSync(releaseWorkflowPath)).toBe(true);

    const ciWorkflow = fs.readFileSync(ciWorkflowPath, 'utf8');
    const releaseWorkflow = fs.readFileSync(releaseWorkflowPath, 'utf8');

    for (const content of [ciWorkflow, releaseWorkflow]) {
      expect(content).toContain('actions/checkout@v7');

      expect(content).toContain('pnpm/action-setup@v6');

      expect(content).toContain('actions/setup-node@v7');

      expect(content).toContain("node-version: '24'");
    }
  });

  it('configures release.yml for OIDC npm publishing and standalone GitHub Release notes', () => {
    const releaseWorkflow = fs.readFileSync(releaseWorkflowPath, 'utf8');

    expect(releaseWorkflow).toContain(`'${PROTOCOL_PKG}@*'`);

    expect(releaseWorkflow).toContain(`'${MCP_PKG}@*'`);

    expect(releaseWorkflow).toContain('id-token: write');

    expect(releaseWorkflow).toContain("NODE_AUTH_TOKEN: ''");

    expect(releaseWorkflow).toContain('npm view');

    expect(releaseWorkflow).toContain('judex-release verify-tag');

    expect(releaseWorkflow).toContain('node tools/release/src/cli.ts notes');

    expect(releaseWorkflow).toContain('needs.publish.outputs.is_prerelease');

    expect(releaseWorkflow).toContain('needs.publish.outputs.is_latest_release');

    expect(releaseWorkflow).not.toContain('NPM_TOKEN');
  });

  it('keeps all non-test release tool sources limited to relative and node: imports', () => {
    const sourceFiles = fs
      .readdirSync(releaseSrcDir)
      .filter((entry) => entry.endsWith('.ts') && !entry.endsWith('.test.ts'))
      .sort();

    const disallowed: string[] = [];

    for (const fileName of sourceFiles) {
      const content = fs.readFileSync(path.join(releaseSrcDir, fileName), 'utf8');
      const specifiers = collectModuleSpecifiers(content);

      for (const specifier of specifiers) {
        if (!specifier.startsWith('./') && !specifier.startsWith('node:')) {
          disallowed.push(`${fileName}: ${specifier}`);
        }
      }
    }

    expect(sourceFiles.length).toBeGreaterThan(0);

    expect(disallowed).toEqual([]);
  });
});
