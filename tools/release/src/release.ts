import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { extractVersionNotes, injectReleaseNote, renderChangelog } from './changelog.ts';
import { classifyCommits, type CommitRecord, type CommitSummary } from './commits.ts';
import { bumpSemver, parseSemver, resolveNpmDistTag, type BumpKind } from './semver.ts';
import { findLatestPackageTag, parsePackageTag } from './tags.ts';
import {
  DEFAULT_BRANCH,
  RELEASE_TARGETS,
  resolveReleaseTarget,
  type ReleaseTarget,
} from './targets.ts';

export interface ReleaseOptions {
  cwd: string;
  targetKey: 'protocol' | 'mcp';
  bumpOrVersion?: string;
  preid?: string;
  dryRun?: boolean;
  verify?: boolean;
  allowEmpty?: boolean;
  allowBranch?: boolean;
  withMcp?: boolean;
  note?: string;
  cliffBin?: string;
  formatCommand?: readonly string[];
  verifyCommands?: readonly (readonly string[])[];
}

export interface ReleaseResult {
  packageName: string;
  version: string;
  tag: string;
  changelogPath: string;
  preview: string;
  modifiedFiles: string[];
  bundledProtocolReminder: boolean;
  linkedMcp?: ReleaseResult;
}

export interface VerifyTagResult {
  packageName: string;
  packageDir: string;
  version: string;
  isPrerelease: boolean;
  distTag: string;
  isLatestRelease: boolean;
}

const BUMP_KINDS = new Set<string>(['patch', 'minor', 'major', 'prepatch', 'preminor', 'premajor']);
const DEFAULT_FORMAT_CMD: readonly string[] = ['pnpm', 'exec', 'vp', 'fmt'];

const DEFAULT_VERIFY_CMDS: readonly (readonly string[])[] = [
  ['pnpm', 'build'],
  ['pnpm', 'lint'],
  ['pnpm', 'test'],
];

const DIGITS_RE = /^\d+$/;
const NEXT_SECTION_RE = /^## \[/;

function runGit(cwd: string, args: readonly string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function runCmd(cwd: string, cmd: readonly string[], extra: readonly string[] = []) {
  const [bin, ...baseArgs] = cmd;

  if (!bin) throw new Error('Release command binary must not be empty.');

  execFileSync(bin, [...baseArgs, ...extra], { cwd, stdio: ['ignore', 'inherit', 'inherit'] });
}

function readJson(filePath: string) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
}

function writeOut(cwd: string, relOrAbs: string, text: string, append: boolean) {
  const outPath = path.resolve(cwd, relOrAbs);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  if (append) fs.appendFileSync(outPath, text, 'utf8');
  else fs.writeFileSync(outPath, text, 'utf8');
}

function jsonStep(obj: unknown, key: string, fullPath: readonly string[], file: string) {
  if (Array.isArray(obj) && DIGITS_RE.test(key)) return obj[Number(key)];

  if (typeof obj === 'object' && obj !== null && Object.hasOwn(obj, key))
    return (obj as Record<string, unknown>)[key];

  throw new Error(`Missing JSON path "${fullPath.join('.')}" in ${file}.`);
}

function getJsonAt(root: unknown, keys: readonly string[], file: string) {
  const value = keys.reduce<unknown>((acc, key) => jsonStep(acc, key, keys, file), root);

  if (typeof value !== 'string')
    throw new Error(`Expected string at "${keys.join('.')}" in ${file}.`);

  return value;
}

function setJsonAt(root: unknown, keys: readonly string[], value: string, file: string) {
  const parent = keys
    .slice(0, -1)
    .reduce<unknown>((acc, key) => jsonStep(acc, key, keys, file), root);

  const leaf = keys.at(-1) ?? '';

  if (Array.isArray(parent) && DIGITS_RE.test(leaf)) parent[Number(leaf)] = value;
  else if (typeof parent === 'object' && parent !== null && Object.hasOwn(parent, leaf)) {
    (parent as Record<string, unknown>)[leaf] = value;
  } else throw new Error(`Missing JSON path "${keys.join('.')}" in ${file}.`);
}

function listTags(cwd: string) {
  const out = runGit(cwd, ['tag', '--list']).trim();

  return out
    ? out
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
}

function readCommits(cwd: string, prevTag: string | null, paths: readonly string[]) {
  const raw = runGit(cwd, [
    'log',
    prevTag ? `${prevTag}..HEAD` : 'HEAD',
    '--format=%H%x1f%s%x1f%b%x1e',
    '--',
    ...paths,
  ]);

  const records: CommitRecord[] = [];

  for (const chunk of raw.split('\x1e')) {
    const [sha = '', subject = '', ...bodyParts] = chunk
      .replace(/^\r?\n+|\r?\n+$/g, '')
      .split('\x1f');

    if (sha && subject) records.push({ sha, subject, body: bodyParts.join('\x1f') });
  }

  return records;
}

function readPkgVersion(cwd: string, pkgDir: string) {
  const rel = path.posix.join(pkgDir, 'package.json');
  const version = getJsonAt(readJson(path.join(cwd, rel)), ['version'], rel);

  parseSemver(version);

  return version;
}

function resolveTagTarget(tag: string) {
  const parsed = parsePackageTag(tag);

  if (!parsed)
    throw new Error(`Invalid package release tag: "${tag}". Expected "<package>@<semver>".`);

  return { parsed, target: resolveReleaseTarget(parsed.packageName) };
}

function readChangelog(cwd: string, target: ReleaseTarget) {
  const fullPath = path.resolve(cwd, target.changelogPath);

  if (!fs.existsSync(fullPath))
    throw new Error(`Changelog file "${target.changelogPath}" does not exist.`);

  return fs.readFileSync(fullPath, 'utf8');
}

function manifestEntries(target: ReleaseTarget) {
  return [
    { path: path.posix.join(target.packageDir, 'package.json'), jsonPath: ['version'] as const },
    ...target.extraManifests,
  ];
}

function sliceSection(markdown: string, version: string) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp(`^## \\[${escaped}\\](?:\\([^)]+\\))? - \\d{4}-\\d{2}-\\d{2}$`);
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((line) => heading.test(line));

  if (start === -1) throw new Error(`Version ${version} not found in changelog.`);

  const next = lines.findIndex((line, i) => i > start && NEXT_SECTION_RE.test(line));
  let end = next === -1 ? lines.length : next;

  while (end > start + 1 && lines[end - 1]?.trim() === '') end -= 1;

  return `${lines.slice(start, end).join('\n')}\n`;
}

function checkPreconditions(cwd: string, dryRun: boolean, allowBranch: boolean) {
  if (dryRun) return;

  if (runGit(cwd, ['status', '--porcelain']).trim())
    throw new Error('Working tree is not clean. Commit or stash changes before releasing.');

  if (allowBranch) return;

  const branch = runGit(cwd, ['branch', '--show-current']).trim();

  if (branch !== DEFAULT_BRANCH) {
    throw new Error(
      `Releases must be run from "${DEFAULT_BRANCH}" (current: "${branch || 'detached HEAD'}"). Pass --allow-branch to override.`,
    );
  }
}

function assertExplicitTagFree(pkgName: string, tags: readonly string[], bumpOrVersion?: string) {
  if (!bumpOrVersion || BUMP_KINDS.has(bumpOrVersion)) return;

  parseSemver(bumpOrVersion);

  const tag = `${pkgName}@${bumpOrVersion}`;

  if (tags.includes(tag)) throw new Error(`Release tag "${tag}" already exists.`);
}

function checkCommitGate(
  pkgName: string,
  prevTag: string | null,
  summary: CommitSummary,
  allowEmpty: boolean,
  note?: string,
) {
  if (allowEmpty && !note) throw new Error('--allow-empty requires a non-empty --note "<text>".');

  if (prevTag && summary.visibleCount === 0 && (!allowEmpty || !note)) {
    throw new Error(
      `No visible commits for ${pkgName} since ${prevTag}. Skipped commits: ${summary.skippedSubjects.join(', ') || '(none)'}. Pass --allow-empty --note "<text>" to cut an explicit release.`,
    );
  }
}

function pickVersion(
  current: string,
  prevTag: string | null,
  summary: CommitSummary,
  preid: string,
  bumpOrVersion?: string,
) {
  if (bumpOrVersion)
    return BUMP_KINDS.has(bumpOrVersion)
      ? bumpSemver(current, bumpOrVersion as BumpKind, preid)
      : bumpOrVersion;

  return prevTag ? bumpSemver(current, summary.recommendedBump ?? 'patch', preid) : current;
}

function renderNotes(ctx: {
  opts: ReleaseOptions;
  target: ReleaseTarget;
  version: string;
  nextTag: string;
  prevTag: string | null;
  visibleCount: number;
  note?: string;
  heading: 'Dependencies' | 'Notes';
}) {
  const dryRun = ctx.opts.dryRun ?? false;
  const fullPath = path.resolve(ctx.opts.cwd, ctx.target.changelogPath);
  const isInitial = !ctx.prevTag || !fs.existsSync(fullPath);

  const meta = {
    version: ctx.version,
    nextTag: ctx.nextTag,
    prevTag: ctx.prevTag,
    date: new Date().toISOString().slice(0, 10),
    note: ctx.note ?? '',
    heading: ctx.heading,
  };

  if (ctx.prevTag && ctx.visibleCount === 0 && ctx.note) {
    if (dryRun) return injectReleaseNote('', meta);

    const updated = injectReleaseNote(
      fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : '',
      meta,
    );

    writeOut(ctx.opts.cwd, ctx.target.changelogPath, updated, false);

    return sliceSection(updated, ctx.version);
  }

  let md = renderChangelog({
    cwd: ctx.opts.cwd,
    configPath: 'cliff.toml',
    packageName: ctx.target.packageName,
    includePaths: ctx.target.includePaths,
    nextTag: ctx.nextTag,
    changelogPath: ctx.target.changelogPath,
    isInitial,
    dryRun,
    cliffBin: ctx.opts.cliffBin,
  });

  if (ctx.note) {
    md = injectReleaseNote(md, meta);

    if (!dryRun) fs.writeFileSync(fullPath, md, 'utf8');
  }

  return dryRun || isInitial ? md : sliceSection(md, ctx.version);
}

function syncManifests(cwd: string, target: ReleaseTarget, version: string) {
  const entries = manifestEntries(target);

  for (const entry of entries) {
    const data = readJson(path.join(cwd, entry.path));

    setJsonAt(data, entry.jsonPath, version, entry.path);

    writeOut(cwd, entry.path, `${JSON.stringify(data, null, 2)}\n`, false);
  }

  return [...entries.map((e) => e.path), target.changelogPath];
}

function runChecks(cwd: string, cmds: readonly (readonly string[])[], files: readonly string[]) {
  for (const cmd of cmds) {
    try {
      runCmd(cwd, cmd);
    } catch {
      throw new Error(
        `Verification command failed: ${cmd.join(' ')}. Release aborted; inspect or revert: ${files.join(', ')}.`,
      );
    }
  }
}

function executeLinkedMcp(
  opts: ReleaseOptions,
  protoPkg: string,
  protoVer: string,
  preid: string,
  tags: readonly string[],
) {
  const mcp = RELEASE_TARGETS.mcp;
  const prevMcp = findLatestPackageTag(opts.dryRun ? tags : listTags(opts.cwd), mcp.packageName);
  const commits = readCommits(opts.cwd, prevMcp, mcp.includePaths);
  const summary = classifyCommits(commits, readPkgVersion(opts.cwd, mcp.packageDir));
  const pre = parseSemver(protoVer).prerelease;
  let linkedPreid: string | undefined;

  if (pre.length > 0) linkedPreid = typeof pre[0] === 'string' && pre[0] ? pre[0] : preid;

  const bump = summary.hasBreaking || summary.hasFeature ? 'preminor' : 'prepatch';
  const linkedBump = linkedPreid ? bump : undefined;

  return executeRelease(
    {
      ...opts,
      targetKey: 'mcp',
      bumpOrVersion: linkedBump,
      preid: linkedPreid,
      withMcp: false,
      allowEmpty: true,
      note: `Updated bundled ${protoPkg} to ${protoVer}`,
    },
    'Dependencies',
  );
}

function executeRelease(opts: ReleaseOptions, heading: 'Dependencies' | 'Notes') {
  const target = resolveReleaseTarget(opts.targetKey);
  const dryRun = opts.dryRun ?? false;
  const withMcp = opts.withMcp ?? false;
  const preid = opts.preid ?? 'rc';
  const note = opts.note?.trim() || undefined;

  if (withMcp && target.key !== 'protocol')
    throw new Error('--with-mcp is only supported when releasing protocol.');

  checkPreconditions(opts.cwd, dryRun, opts.allowBranch ?? false);

  const currentVersion = readPkgVersion(opts.cwd, target.packageDir);
  const allTags = listTags(opts.cwd);

  assertExplicitTagFree(target.packageName, allTags, opts.bumpOrVersion);

  const prevTag = findLatestPackageTag(allTags, target.packageName);
  const commits = readCommits(opts.cwd, prevTag, target.includePaths);
  const summary = classifyCommits(commits, currentVersion);

  checkCommitGate(target.packageName, prevTag, summary, opts.allowEmpty ?? false, note);

  const nextVersion = pickVersion(currentVersion, prevTag, summary, preid, opts.bumpOrVersion);
  const nextTag = `${target.packageName}@${nextVersion}`;

  if (allTags.includes(nextTag)) throw new Error(`Release tag "${nextTag}" already exists.`);

  const protoChanged =
    target.key === 'protocol' &&
    !withMcp &&
    readCommits(opts.cwd, prevTag, ['packages/protocol/src/**']).length > 0;

  const preview = renderNotes({
    opts,
    target,
    version: nextVersion,
    nextTag,
    prevTag,
    visibleCount: summary.visibleCount,
    note,
    heading,
  });

  const modifiedFiles = [...manifestEntries(target).map((m) => m.path), target.changelogPath];

  if (!dryRun) {
    const synced = syncManifests(opts.cwd, target, nextVersion);
    const fmtCmd = opts.formatCommand ?? DEFAULT_FORMAT_CMD;

    if (fmtCmd.length > 0) runCmd(opts.cwd, fmtCmd, synced);

    if (opts.verify ?? true)
      runChecks(opts.cwd, opts.verifyCommands ?? DEFAULT_VERIFY_CMDS, synced);

    runGit(opts.cwd, ['add', '--', ...synced]);

    runGit(opts.cwd, ['commit', '-m', `chore(release): ${nextTag}`]);

    runGit(opts.cwd, ['tag', '-a', nextTag, '-m', nextTag]);
  }

  const result: ReleaseResult = {
    packageName: target.packageName,
    version: nextVersion,
    tag: nextTag,
    changelogPath: target.changelogPath,
    preview,
    modifiedFiles,
    bundledProtocolReminder: protoChanged,
  };

  if (withMcp)
    result.linkedMcp = executeLinkedMcp(opts, target.packageName, nextVersion, preid, allTags);

  return result;
}

export function runRelease(options: ReleaseOptions) {
  return executeRelease(options, 'Notes');
}

export function verifyReleaseTag(cwd: string, tag: string, githubOutputPath?: string) {
  const { parsed, target } = resolveTagTarget(tag);
  const semver = parseSemver(parsed.version);

  for (const entry of manifestEntries(target)) {
    const version = getJsonAt(readJson(path.join(cwd, entry.path)), entry.jsonPath, entry.path);

    if (version !== parsed.version)
      throw new Error(
        `Version mismatch in ${entry.path}: expected ${parsed.version}, found ${version}.`,
      );
  }

  extractVersionNotes(readChangelog(cwd, target), parsed.version);

  const isPrerelease = semver.prerelease.length > 0;
  const distTag = resolveNpmDistTag(parsed.version);
  const isLatestRelease = target.isLatestGithubRelease && !isPrerelease;
  const outputLines = `package_name=${target.packageName}\nversion=${parsed.version}\nis_prerelease=${String(isPrerelease)}\ndist_tag=${distTag}\nis_latest_release=${String(isLatestRelease)}\n`;

  if (githubOutputPath) writeOut(cwd, githubOutputPath, outputLines, true);

  return {
    packageName: target.packageName,
    packageDir: target.packageDir,
    version: parsed.version,
    isPrerelease,
    distTag,
    isLatestRelease,
  } satisfies VerifyTagResult;
}

export function extractReleaseNotes(cwd: string, tag: string, outputPath?: string) {
  const { parsed, target } = resolveTagTarget(tag);
  const notes = extractVersionNotes(readChangelog(cwd, target), parsed.version);

  if (outputPath) writeOut(cwd, outputPath, `${notes}\n`, false);

  return notes;
}
