import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import {
  buildTagPattern,
  extractVersionNotes,
  injectReleaseNote,
  renderChangelog,
} from './changelog.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const REAL_CLIFF_BIN = path.join(REPO_ROOT, 'node_modules', '.bin', 'git-cliff');
const REAL_CLIFF_CONFIG = path.join(REPO_ROOT, 'cliff.toml');

interface RenderFixtures {
  initialDryRun: string;
  initialWritten: string;
  incrementalDryRun: string;
  incrementalWritten: string;
  localBinOutput: string;
  pathFallbackOutput: string;
  explicitBinOutput: string;
  filteredEdgeOutput: string;
}

const tempDirs: string[] = [];
let fixtures: RenderFixtures;

function runGit(cwd: string, args: readonly string[]) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function commitFile(cwd: string, relPath: string, content: string, message: string) {
  const fullPath = path.join(cwd, relPath);

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });

  fs.writeFileSync(fullPath, content);

  runGit(cwd, ['add', relPath]);

  runGit(cwd, ['commit', '-m', message]);
}

function initFixtureRepo(withLocalBin: boolean) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'judex-release-changelog-'));

  tempDirs.push(dir);

  runGit(dir, ['init']);

  runGit(dir, ['config', 'user.name', 'Release Test']);

  runGit(dir, ['config', 'user.email', 'release-test@example.com']);

  fs.copyFileSync(REAL_CLIFF_CONFIG, path.join(dir, 'cliff.toml'));

  if (withLocalBin) {
    const binDir = path.join(dir, 'node_modules', '.bin');

    fs.mkdirSync(binDir, { recursive: true });

    fs.symlinkSync(REAL_CLIFF_BIN, path.join(binDir, 'git-cliff'));
  }

  commitFile(dir, 'packages/mcp/index.ts', 'export const v = 1;\n', 'feat(mcp): add initial tool');

  commitFile(
    dir,
    'packages/protocol/index.ts',
    'export const p = 1;\n',
    'feat(protocol): add protocol type',
  );

  return dir;
}

beforeAll(() => {
  const repoWithLocalBin = initFixtureRepo(true);

  const initialDryRun = renderChangelog({
    cwd: repoWithLocalBin,
    configPath: 'cliff.toml',
    packageName: '@judexlabs/browser-extension-mcp',
    includePaths: ['packages/mcp/**'],
    nextTag: '@judexlabs/browser-extension-mcp@0.1.0',
    changelogPath: 'packages/mcp/CHANGELOG.md',
    isInitial: true,
    dryRun: true,
  });

  const localBinOutput = initialDryRun;

  const initialWritten = renderChangelog({
    cwd: repoWithLocalBin,
    configPath: 'cliff.toml',
    packageName: '@judexlabs/browser-extension-mcp',
    includePaths: ['packages/mcp/**'],
    nextTag: '@judexlabs/browser-extension-mcp@0.1.0',
    changelogPath: 'packages/mcp/CHANGELOG.md',
    isInitial: true,
    dryRun: false,
  });

  runGit(repoWithLocalBin, ['tag', '@judexlabs/browser-extension-mcp@0.1.0']);

  commitFile(
    repoWithLocalBin,
    'packages/mcp/index.ts',
    'export const v = 2;\n',
    'fix(mcp): handle timeout cleanly',
  );

  commitFile(
    repoWithLocalBin,
    'packages/protocol/index.ts',
    'export const p = 2;\n',
    'feat(protocol): add unrelated protocol feature',
  );

  const incrementalDryRun = renderChangelog({
    cwd: repoWithLocalBin,
    configPath: 'cliff.toml',
    packageName: '@judexlabs/browser-extension-mcp',
    includePaths: ['packages/mcp/**'],
    nextTag: '@judexlabs/browser-extension-mcp@0.1.1',
    changelogPath: 'packages/mcp/CHANGELOG.md',
    isInitial: false,
    dryRun: true,
  });

  const incrementalWritten = renderChangelog({
    cwd: repoWithLocalBin,
    configPath: 'cliff.toml',
    packageName: '@judexlabs/browser-extension-mcp',
    includePaths: ['packages/mcp/**'],
    nextTag: '@judexlabs/browser-extension-mcp@0.1.1',
    changelogPath: 'packages/mcp/CHANGELOG.md',
    isInitial: false,
    dryRun: false,
  });

  const repoWithoutLocalBin = initFixtureRepo(false);
  const previousPath = process.env.PATH ?? '';

  process.env.PATH = `${path.dirname(REAL_CLIFF_BIN)}${path.delimiter}${previousPath}`;

  let pathFallbackOutput = '';

  try {
    pathFallbackOutput = renderChangelog({
      cwd: repoWithoutLocalBin,
      configPath: 'cliff.toml',
      packageName: '@judexlabs/browser-extension-mcp',
      includePaths: ['packages/mcp/**'],
      nextTag: '@judexlabs/browser-extension-mcp@0.1.0',
      changelogPath: 'packages/mcp/CHANGELOG.md',
      isInitial: true,
      dryRun: true,
    });
  } finally {
    process.env.PATH = previousPath;
  }

  const explicitBinOutput = renderChangelog({
    cwd: repoWithoutLocalBin,
    configPath: 'cliff.toml',
    packageName: '@judexlabs/browser-extension-mcp',
    includePaths: ['packages/mcp/**'],
    nextTag: '@judexlabs/browser-extension-mcp@0.1.0',
    changelogPath: 'packages/mcp/CHANGELOG.md',
    isInitial: true,
    dryRun: true,
    cliffBin: REAL_CLIFF_BIN,
  });

  const filteredEdgeRepo = initFixtureRepo(true);

  commitFile(
    filteredEdgeRepo,
    'packages/mcp/index.ts',
    'export const v = 2;\n',
    'revert: undo temporary change',
  );

  commitFile(
    filteredEdgeRepo,
    'packages/mcp/index.ts',
    'export const v = 3;\n',
    'feature: ignore non-standard prefix',
  );

  commitFile(
    filteredEdgeRepo,
    'packages/mcp/index.ts',
    'export const v = 4;\n',
    'chore(mcp): internal tweak',
  );

  commitFile(
    filteredEdgeRepo,
    'packages/mcp/index.ts',
    'export const v = 5;\n',
    'chore(protocol): drop legacy field\n\nBREAKING CHANGE: removed legacy field',
  );

  const filteredEdgeOutput = renderChangelog({
    cwd: filteredEdgeRepo,
    configPath: 'cliff.toml',
    packageName: '@judexlabs/browser-extension-mcp',
    includePaths: ['packages/mcp/**'],
    nextTag: '@judexlabs/browser-extension-mcp@0.2.0',
    changelogPath: 'packages/mcp/CHANGELOG.md',
    isInitial: true,
    dryRun: true,
  });

  fixtures = {
    initialDryRun,
    initialWritten,
    incrementalDryRun,
    incrementalWritten,
    localBinOutput,
    pathFallbackOutput,
    explicitBinOutput,
    filteredEdgeOutput,
  };
});

afterAll(() => {
  for (const dir of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('buildTagPattern', () => {
  it('escapes regex metacharacters and matches only exact package semver tags', () => {
    const mcpPattern = new RegExp(buildTagPattern('@judexlabs/browser-extension-mcp'));

    expect(mcpPattern.test('@judexlabs/browser-extension-mcp@0.1.0')).toBe(true);
    expect(mcpPattern.test('@judexlabs/browser-extension-mcp@0.2.0-rc.1')).toBe(true);
    expect(mcpPattern.test('@judexlabs/browser-extension-protocol@0.1.0')).toBe(false);
    expect(mcpPattern.test('prefix/@judexlabs/browser-extension-mcp@0.1.0')).toBe(false);
    expect(mcpPattern.test('@judexlabs/browser-extension-mcp@v0.1.0')).toBe(false);
    expect(mcpPattern.test('@judexlabs/browser-extension-mcp@01.0.0')).toBe(false);

    const metaPattern = new RegExp(buildTagPattern('@scope/pkg.name+1'));

    expect(metaPattern.test('@scope/pkg.name+1@1.0.0')).toBe(true);
    expect(metaPattern.test('@scope/pkgxname+1@1.0.0')).toBe(false);
    expect(metaPattern.test('@scope/pkg.name1@1.0.0')).toBe(false);
  });
});

describe('renderChangelog', () => {
  it('resolves local node_modules/.bin/git-cliff, explicit cliffBin, and PATH fallback', () => {
    expect(fixtures.localBinOutput).toContain('# Changelog');
    expect(fixtures.localBinOutput).toContain('## [0.1.0]');
    expect(fixtures.pathFallbackOutput).toContain('# Changelog');
    expect(fixtures.pathFallbackOutput).toContain('## [0.1.0]');
    expect(fixtures.explicitBinOutput).toContain('# Changelog');
    expect(fixtures.explicitBinOutput).toContain('## [0.1.0]');
  });

  it('renders initial and incremental changelogs scoped to includePaths', () => {
    expect(fixtures.initialDryRun).toContain('Add initial tool');
    expect(fixtures.initialDryRun).not.toContain('add protocol type');
    expect(fixtures.initialWritten).toContain('## [0.1.0]');
    expect(fixtures.initialWritten).toContain('Add initial tool');

    expect(fixtures.incrementalDryRun).not.toContain('# Changelog');
    expect(fixtures.incrementalDryRun).toContain('## [0.1.1]');
    expect(fixtures.incrementalDryRun).toContain('Handle timeout cleanly');
    expect(fixtures.incrementalDryRun).not.toContain('add unrelated protocol feature');

    expect(fixtures.incrementalWritten).toContain('# Changelog');
    expect(fixtures.incrementalWritten).toContain('## [0.1.1]');
    expect(fixtures.incrementalWritten).toContain('## [0.1.0]');

    expect(extractVersionNotes(fixtures.incrementalWritten, '0.1.1')).toContain(
      'Handle timeout cleanly',
    );

    expect(extractVersionNotes(fixtures.incrementalWritten, '0.1.0')).toContain('Add initial tool');
  });

  it('filters revert, non-standard, and skipped commits while rendering protected breaking commits', () => {
    expect(fixtures.filteredEdgeOutput).toContain('### Features');
    expect(fixtures.filteredEdgeOutput).toContain('Add initial tool');
    expect(fixtures.filteredEdgeOutput).toContain('### Breaking Changes');
    expect(fixtures.filteredEdgeOutput).toContain('**[BREAKING]** **protocol:** Drop legacy field');
    expect(fixtures.filteredEdgeOutput).not.toContain('### Revert');
    expect(fixtures.filteredEdgeOutput).not.toContain('### Chore');
    expect(fixtures.filteredEdgeOutput).not.toContain('Undo temporary change');
    expect(fixtures.filteredEdgeOutput).not.toContain('undo temporary change');
    expect(fixtures.filteredEdgeOutput).not.toContain('Ignore non-standard prefix');
    expect(fixtures.filteredEdgeOutput).not.toContain('ignore non-standard prefix');
    expect(fixtures.filteredEdgeOutput).not.toContain('Internal tweak');
    expect(fixtures.filteredEdgeOutput).not.toContain('internal tweak');
  });
});

describe('injectReleaseNote', () => {
  it('appends ### Dependencies to an existing version section while keeping existing groups', () => {
    const markdown = [
      '# Changelog',
      '',
      '## [0.1.1] - 2026-12-20',
      '',
      '### Features',
      '',
      '- **mcp:** Add tool',
      '',
      '## [0.1.0] - 2026-12-19',
      '',
      '### Features',
      '',
      '- Initial release',
      '',
    ].join('\n');

    const updated = injectReleaseNote(markdown, {
      version: '0.1.1',
      nextTag: '@judexlabs/browser-extension-mcp@0.1.1',
      prevTag: '@judexlabs/browser-extension-mcp@0.1.0',
      date: '2026-12-20',
      note: 'Updated `@judexlabs/browser-extension-protocol` to `0.1.1`.',
    });

    expect(updated).toContain('### Features\n\n- **mcp:** Add tool');

    expect(updated).toContain(
      '### Dependencies\n\n- Updated `@judexlabs/browser-extension-protocol` to `0.1.1`.',
    );

    expect(extractVersionNotes(updated, '0.1.1')).toBe(
      [
        '### Features',
        '',
        '- **mcp:** Add tool',
        '',
        '### Dependencies',
        '',
        '- Updated `@judexlabs/browser-extension-protocol` to `0.1.1`.',
      ].join('\n'),
    );

    expect(extractVersionNotes(updated, '0.1.0')).toBe('### Features\n\n- Initial release');
  });

  it('appends to an existing ### Dependencies subsection without duplicating the heading', () => {
    const markdown = [
      '## [0.1.1] - 2026-12-20',
      '',
      '### Dependencies',
      '',
      '- **deps:** Bump ws to 8.24.0',
      '',
    ].join('\n');

    const updated = injectReleaseNote(markdown, {
      version: '0.1.1',
      nextTag: '@judexlabs/browser-extension-mcp@0.1.1',
      prevTag: null,
      date: '2026-12-20',
      note: 'Updated `@judexlabs/browser-extension-protocol` to `0.1.1`.',
    });

    expect(updated.match(/### Dependencies/g)).toHaveLength(1);

    expect(extractVersionNotes(updated, '0.1.1')).toBe(
      [
        '### Dependencies',
        '',
        '- **deps:** Bump ws to 8.24.0',
        '- Updated `@judexlabs/browser-extension-protocol` to `0.1.1`.',
      ].join('\n'),
    );
  });

  it('synthesizes a new version section when markdown only has a header or is empty', () => {
    const headerOnly = [
      '# Changelog',
      '',
      'All notable changes to this package will be documented in this file.',
      '',
    ].join('\n');

    const withHeader = injectReleaseNote(headerOnly, {
      version: '0.1.1',
      nextTag: '@judexlabs/browser-extension-mcp@0.1.1',
      prevTag: '@judexlabs/browser-extension-mcp@0.1.0',
      date: '2026-12-20',
      note: 'Updated `@judexlabs/browser-extension-protocol` to `0.1.1`.',
    });

    expect(withHeader).toContain(
      '## [0.1.1](https://github.com/judexlabs/browser-extension-mcp/compare/@judexlabs/browser-extension-mcp@0.1.0...@judexlabs/browser-extension-mcp@0.1.1) - 2026-12-20',
    );

    expect(withHeader).toContain(
      '### Dependencies\n\n- Updated `@judexlabs/browser-extension-protocol` to `0.1.1`.',
    );

    const fromEmpty = injectReleaseNote('', {
      version: '0.1.1',
      nextTag: '@judexlabs/browser-extension-mcp@0.1.1',
      prevTag: '@judexlabs/browser-extension-mcp@0.1.0',
      date: '2026-12-20',
      note: 'Sync workspace dependency.',
    });

    expect(fromEmpty).toBe(
      [
        '## [0.1.1](https://github.com/judexlabs/browser-extension-mcp/compare/@judexlabs/browser-extension-mcp@0.1.0...@judexlabs/browser-extension-mcp@0.1.1) - 2026-12-20',
        '',
        '### Dependencies',
        '',
        '- Sync workspace dependency.',
        '',
      ].join('\n'),
    );

    const withExistingOlder = injectReleaseNote(
      ['# Changelog', '', '## [0.1.0] - 2026-12-19', '', '### Features', '', '- Init', ''].join(
        '\n',
      ),
      {
        version: '0.1.1',
        nextTag: '@judexlabs/browser-extension-mcp@0.1.1',
        prevTag: null,
        date: '2026-12-20',
        note: 'Release notes.',
        heading: 'Notes',
      },
    );

    expect(withExistingOlder.indexOf('## [0.1.1] - 2026-12-20')).toBeLessThan(
      withExistingOlder.indexOf('## [0.1.0] - 2026-12-19'),
    );

    expect(extractVersionNotes(withExistingOlder, '0.1.1')).toBe('### Notes\n\n- Release notes.');
  });
});

describe('extractVersionNotes', () => {
  it('extracts only the exact matching version section without bleeding into prereleases or body mentions', () => {
    const markdown = [
      '# Changelog',
      '',
      'All notable changes to this package will be documented in this file.',
      '',
      '## [0.2.0](https://github.com/judexlabs/browser-extension-mcp/compare/@judexlabs/browser-extension-mcp@0.1.0...@judexlabs/browser-extension-mcp@0.2.0) - 2026-12-21',
      '',
      '### Features',
      '',
      '- **mcp:** Follow-up to [0.1.0] release',
      '',
      '## [0.1.0] - 2026-12-20',
      '',
      '### Features',
      '',
      '- **mcp:** Initial stable release (see [0.1.0] notes)',
      '',
      '## [0.1.0-rc.1] - 2026-12-19',
      '',
      '### Features',
      '',
      '- **mcp:** Release candidate',
      '',
    ].join('\n');

    expect(extractVersionNotes(markdown, '0.1.0')).toBe(
      ['### Features', '', '- **mcp:** Initial stable release (see [0.1.0] notes)'].join('\n'),
    );

    expect(extractVersionNotes(markdown, '0.2.0')).toBe(
      ['### Features', '', '- **mcp:** Follow-up to [0.1.0] release'].join('\n'),
    );

    expect(extractVersionNotes(markdown, '0.1.0-rc.1')).toBe(
      ['### Features', '', '- **mcp:** Release candidate'].join('\n'),
    );
  });

  it('throws an explicit Error when the version is missing or its section body is empty', () => {
    const markdown = [
      '# Changelog',
      '',
      '## [0.2.0] - 2026-12-21',
      '',
      '## [0.1.0] - 2026-12-20',
      '',
      '### Features',
      '',
      '- Init',
      '',
    ].join('\n');

    expect(() => extractVersionNotes(markdown, '0.3.0')).toThrow(/0\.3\.0/);
    expect(() => extractVersionNotes(markdown, '0.2.0')).toThrow(/0\.2\.0/);
  });
});
