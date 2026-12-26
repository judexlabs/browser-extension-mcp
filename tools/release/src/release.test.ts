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
  'plugins/inquest/.antigravity-plugin/plugin.json',
  'plugins/inquest/.claude-plugin/plugin.json',
  'plugins/inquest/.codex-plugin/plugin.json',
  '.claude-plugin/marketplace.json',
];

const MCP_PKG = '@judexlabs/inquest-mcp';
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

function releaseQuiet(cwd: string, extra: Partial<ReleaseOptions> = {}) {
  return runRelease({
    cwd,
    targetKey: 'mcp',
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

  writeJson(path.join(dir, 'packages/mcp/package.json'), {
    name: MCP_PKG,
    version: '0.1.0',
    type: 'module',
  });

  for (const relPath of MANIFEST_PATHS.slice(0, 3)) {
    writeJson(path.join(dir, relPath), { name: 'inquest', version: '0.1.0' });
  }

  writeJson(path.join(dir, '.claude-plugin/marketplace.json'), {
    name: 'inquest',
    plugins: [{ name: 'inquest', version: '0.1.0' }],
  });

  writeFileRel(dir, 'packages/mcp/src/index.ts', 'export const m = 1;\n');

  writeFileRel(dir, 'plugins/inquest/skills/inquest/SKILL.md', '# Inquest Skill\n');

  writeFileRel(dir, 'docs/notes.md', '# Docs\n');

  runGit(dir, ['add', '--', '.']);

  runGit(dir, ['commit', '-m', 'feat(mcp): add initial relay']);

  commitFile(dir, 'packages/mcp/src/server.ts', 'export const s = 1;\n', 'feat(mcp): add server');

  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('initial 0.1.0 mcp release and dry-run', () => {
  let dryMcp: ReleaseResult;
  let dryState: { commits: string; tags: string; mcpLog: boolean };
  let mcpRelease: ReleaseResult;
  let mcpChangelog: string;
  let mcpPackageJson: Record<string, unknown>;
  let tagType: string;
  let latestSubject: string;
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

    dryMcp = releaseQuiet(repo, { dryRun: true });

    dryState = {
      commits: runGit(repo, ['rev-list', '--count', 'HEAD']).trim(),
      tags: runGit(repo, ['tag', '--list']).trim(),
      mcpLog: fs.existsSync(path.join(repo, 'packages/mcp/CHANGELOG.md')),
    };

    mcpRelease = releaseQuiet(repo, { formatCommand: recordFormat });

    recordedFormatArgs = JSON.parse(fs.readFileSync(argsFile, 'utf8')) as string[];

    fs.rmSync(argsFile, { force: true });

    mcpChangelog = fs.readFileSync(path.join(repo, 'packages/mcp/CHANGELOG.md'), 'utf8');

    mcpPackageJson = readJson(path.join(repo, 'packages/mcp/package.json'));

    tagType = runGit(repo, ['cat-file', '-t', mcpRelease.tag]).trim();

    latestSubject = runGit(repo, ['log', '-n', '1', '--format=%s']).trim();
  });

  it('keeps repository untouched during dry-run', () => {
    expect(dryMcp.version).toBe('0.1.0');

    expect(dryMcp.preview).toContain('## [0.1.0]');

    expect(dryState).toEqual({ commits: '2', tags: '', mcpLog: false });
  });

  it('creates initial changelog, commit, and annotated tag for mcp', () => {
    expect(mcpRelease.tag).toBe(`${MCP_PKG}@0.1.0`);

    expect(mcpChangelog).toContain('## [0.1.0]');

    expect(mcpChangelog).toContain('Add server');

    expect(tagType).toBe('tag');

    expect(latestSubject).toBe(`chore(release): ${MCP_PKG}@0.1.0`);

    expect(mcpPackageJson.version).toBe('0.1.0');

    expect(recordedFormatArgs).toEqual([
      'packages/mcp/package.json',
      ...MANIFEST_PATHS,
      'packages/mcp/CHANGELOG.md',
    ]);
  });
});

describe('path-scoped changelog, plugin attribution, and manifest sync', () => {
  let mcpRelease: ReleaseResult;
  let mcpChangelog: string;
  let versions: { mcp: unknown; manifests: Array<string | undefined> };

  beforeAll(() => {
    const repo = initFixtureRepo();

    releaseQuiet(repo);

    commitFile(
      repo,
      'docs/notes.md',
      '# Updated docs\n',
      'feat(docs): document future roadmap outside mcp paths',
    );

    commitFile(
      repo,
      'plugins/inquest/skills/inquest/SKILL.md',
      '# Inquest Skill v2\n',
      'fix(plugin): clarify inquest prompt',
    );

    mcpRelease = releaseQuiet(repo);

    mcpChangelog = fs.readFileSync(path.join(repo, 'packages/mcp/CHANGELOG.md'), 'utf8');

    versions = {
      mcp: readJson(path.join(repo, 'packages/mcp/package.json')).version,
      manifests: readManifestVersions(repo),
    };
  });

  it('scopes changelog entries to mcp/plugin paths and emits compare headings', () => {
    expect(mcpRelease.version).toBe('0.1.1');

    expect(mcpChangelog).toContain(
      `## [0.1.1](https://github.com/judexlabs/inquest/compare/${MCP_PKG}@0.1.0...${MCP_PKG}@0.1.1) - `,
    );

    expect(mcpChangelog).toContain('Clarify inquest prompt');

    expect(mcpChangelog).not.toContain('Document future roadmap outside mcp paths');
  });

  it('synchronizes all four plugin and marketplace manifests with mcp version', () => {
    expect(versions).toEqual({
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
  let mcpChangelog: string;

  beforeAll(() => {
    const repo = initFixtureRepo();

    releaseQuiet(repo);

    commitFile(repo, 'packages/mcp/src/a.test.ts', 'export const t = 1;\n', 'test(mcp): add test');

    noVisibleError = captureErrorMessage(() => releaseQuiet(repo));

    missingNoteError = captureErrorMessage(() => releaseQuiet(repo, { allowEmpty: true }));

    emptyRelease = releaseQuiet(repo, {
      allowEmpty: true,
      note: 'Repackage for Node 24',
    });

    commitFile(repo, 'packages/mcp/src/deps.ts', 'export const ws = 8;\n', 'chore(deps): bump ws');

    depsRelease = releaseQuiet(repo);

    mcpChangelog = fs.readFileSync(path.join(repo, 'packages/mcp/CHANGELOG.md'), 'utf8');
  });

  it('rejects releases with only skipped commits or allow-empty without note', () => {
    expect(noVisibleError).toContain('No visible commits');

    expect(noVisibleError).toContain('test(mcp): add test');

    expect(missingNoteError).toContain('--note');
  });

  it('supports allow-empty with note and promotes chore(deps) to patch under Dependencies', () => {
    expect(emptyRelease.version).toBe('0.1.1');

    expect(mcpChangelog).toContain('## [0.1.1]');

    expect(mcpChangelog).toContain('Repackage for Node 24');

    expect(depsRelease.version).toBe('0.1.2');

    expect(mcpChangelog).toContain('## [0.1.2]');

    expect(mcpChangelog).toContain('### Dependencies');

    expect(mcpChangelog).toContain('Bump ws');
  });
});

describe('prerelease channel, duplicate tag guards, branch guards, and rejected targets', () => {
  let preRelease: ReleaseResult;
  let preManifests: Array<string | undefined>;
  let duplicateError: string | null;
  let statusAfterDuplicate: string;
  let wrongBranchError: string | null;
  let verifyFailError: string | null;
  let protocolTargetError: string | null;
  let tagsAfterVerifyFail: string[];

  beforeAll(() => {
    const repo = initFixtureRepo();

    releaseQuiet(repo);

    commitFile(
      repo,
      'packages/mcp/src/server.ts',
      'export const s = 2;\n',
      'feat(mcp): add relay cache',
    );

    preRelease = releaseQuiet(repo, {
      bumpOrVersion: 'preminor',
      preid: 'rc',
    });

    preManifests = readManifestVersions(repo);

    duplicateError = captureErrorMessage(() => releaseQuiet(repo, { bumpOrVersion: '0.1.0' }));

    statusAfterDuplicate = runGit(repo, ['status', '--porcelain']).trim();

    runGit(repo, ['checkout', '-b', 'feat/branch-guard']);

    wrongBranchError = captureErrorMessage(() => releaseQuiet(repo, { bumpOrVersion: '0.3.0' }));

    runGit(repo, ['checkout', 'release']);

    commitFile(repo, 'packages/mcp/src/b.ts', 'export const b = 1;\n', 'fix(mcp): tighten guard');

    verifyFailError = captureErrorMessage(() =>
      releaseQuiet(repo, {
        verify: true,
        verifyCommands: [[process.execPath, '-e', 'process.exit(1)']],
      }),
    );

    tagsAfterVerifyFail = runGit(repo, ['tag', '--list']).trim().split('\n');

    protocolTargetError = captureErrorMessage(() =>
      runRelease({
        cwd: repo,
        targetKey: 'protocol' as 'mcp',
        verify: false,
        cliffBin: REAL_CLIFF_BIN,
        formatCommand: NOOP_FORMAT,
      }),
    );
  });

  it('supports prerelease channels and synchronizes manifests', () => {
    expect(preRelease.tag).toBe(`${MCP_PKG}@0.2.0-rc.0`);

    expect(preManifests).toEqual(['0.2.0-rc.0', '0.2.0-rc.0', '0.2.0-rc.0', '0.2.0-rc.0']);
  });

  it('blocks duplicate tags, non-release branches, failed verification gates, and protocol target', () => {
    expect(duplicateError).toContain('already exists');

    expect(statusAfterDuplicate).toBe('');

    expect(wrongBranchError).toContain('release');

    expect(verifyFailError).toContain('Verification command failed');

    expect(tagsAfterVerifyFail).not.toContain(`${MCP_PKG}@0.2.0`);

    expect(protocolTargetError).toContain('Unknown release target');
  });
});

describe('verifyReleaseTag and extractReleaseNotes', () => {
  let mcpVerified: VerifyTagResult;
  let prereleaseVerified: VerifyTagResult;
  let githubOutputContent: string;
  let errors: {
    manifest: string | null;
    pkg: string | null;
    missingSection: string | null;
    protocolTag: string | null;
  };
  let extractedNotes: string;
  let extractedFileNotes: string;

  beforeAll(() => {
    const repo = initFixtureRepo();
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'judex-release-out-'));

    tempDirs.push(outDir);

    releaseQuiet(repo);

    const ghOutputPath = path.join(outDir, 'github-output.txt');

    mcpVerified = verifyReleaseTag(repo, `${MCP_PKG}@0.1.0`, ghOutputPath);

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

    const manifestPath = path.join(repo, 'plugins/inquest/.claude-plugin/plugin.json');
    const originalManifest = fs.readFileSync(manifestPath, 'utf8');

    writeJson(manifestPath, { name: 'inquest', version: '9.9.9' });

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

    const protocolTagError = captureErrorMessage(() =>
      verifyReleaseTag(repo, '@judexlabs/inquest-protocol@0.1.0'),
    );

    errors = {
      manifest: manifestError,
      pkg: pkgError,
      missingSection: missingSectionError,
      protocolTag: protocolTagError,
    };

    commitFile(repo, 'packages/mcp/src/server.ts', 'export const s = 3;\n', 'feat(mcp): add beta');

    releaseQuiet(repo, { bumpOrVersion: 'preminor', preid: 'rc' });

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

  it('rejects manifest drift, package.json mismatch, missing changelog sections, and protocol tags', () => {
    expect(errors.manifest).toContain('plugin.json');

    expect(errors.pkg).toContain('package.json');

    expect(errors.missingSection).toContain('0.1.0');

    expect(errors.protocolTag).toContain('Unknown release target');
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

  it('configures release.yml for single-target mcp OIDC npm publishing and standalone GitHub Release notes', () => {
    const releaseWorkflow = fs.readFileSync(releaseWorkflowPath, 'utf8');

    expect(releaseWorkflow).not.toContain('@judexlabs/inquest-protocol@*');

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
