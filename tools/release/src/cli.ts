#!/usr/bin/env node
import { sha256Hex } from './canonical.ts';
import { writeInquestMcpManifest } from './manifest.ts';
import {
  extractReleaseNotes,
  runRelease,
  verifyReleaseTag,
  type ReleaseResult,
} from './release.ts';

const USAGE = [
  'Usage:',
  '  judex-release <protocol|mcp> [bump|semver] [--preid <id>] [--dry-run] [--no-verify] [--allow-empty] [--allow-branch] [--with-mcp] [--note <text>]',
  '  judex-release verify-tag --tag <git-tag> [--github-output <path>]',
  '  judex-release notes --tag <git-tag> [--output <file>]',
  '  judex-release manifest [--tag <git-tag>] [--output <file>] [--check]',
].join('\n');

function readFlagValue(args: readonly string[], index: number, flagName: string) {
  const current = args[index];

  if (current !== undefined && current.startsWith(`${flagName}=`)) {
    const value = current.slice(flagName.length + 1);

    if (value.length === 0) {
      throw new Error(`Flag ${flagName} requires a value.`);
    }

    return { value, consumed: 0 };
  }

  const next = args[index + 1];

  if (next === undefined || next.length === 0 || next.startsWith('--')) {
    throw new Error(`Flag ${flagName} requires a value.`);
  }

  return { value: next, consumed: 1 };
}

function printReleaseResult(result: ReleaseResult, dryRun: boolean) {
  const header = dryRun ? `[dry-run] Planned release ${result.tag}` : `Released ${result.tag}`;

  process.stdout.write(`${header}\n`);

  process.stdout.write(`Modified files: ${result.modifiedFiles.join(', ')}\n`);

  process.stdout.write(`\n${result.preview.trimEnd()}\n`);

  if (result.bundledProtocolReminder) {
    process.stdout.write(
      '\nNote: packages/protocol/src changed. Consider releasing mcp as well or passing --with-mcp next time.\n',
    );
  }

  if (result.linkedMcp !== undefined) {
    process.stdout.write('\n');

    printReleaseResult(result.linkedMcp, dryRun);
  }
}

function handleVerifyTag(args: readonly string[], cwd: string) {
  let tag: string | undefined;
  let githubOutput: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];

    if (token === undefined) {
      continue;
    }

    if (token === '--tag' || token.startsWith('--tag=')) {
      const parsed = readFlagValue(args, index, '--tag');

      tag = parsed.value;

      index += parsed.consumed;

      continue;
    }

    if (token === '--github-output' || token.startsWith('--github-output=')) {
      const parsed = readFlagValue(args, index, '--github-output');

      githubOutput = parsed.value;

      index += parsed.consumed;

      continue;
    }

    throw new Error(`Unknown flag for verify-tag: ${token}`);
  }

  if (tag === undefined) {
    throw new Error('verify-tag requires --tag <git-tag>.');
  }

  const verified = verifyReleaseTag(cwd, tag, githubOutput);

  process.stdout.write(
    `Verified ${verified.packageName}@${verified.version} (dist-tag: ${verified.distTag}, latest: ${String(verified.isLatestRelease)})\n`,
  );
}

function handleNotes(args: readonly string[], cwd: string) {
  let tag: string | undefined;
  let output: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];

    if (token === undefined) {
      continue;
    }

    if (token === '--tag' || token.startsWith('--tag=')) {
      const parsed = readFlagValue(args, index, '--tag');

      tag = parsed.value;

      index += parsed.consumed;

      continue;
    }

    if (token === '--output' || token.startsWith('--output=')) {
      const parsed = readFlagValue(args, index, '--output');

      output = parsed.value;

      index += parsed.consumed;

      continue;
    }

    throw new Error(`Unknown flag for notes: ${token}`);
  }

  if (tag === undefined) {
    throw new Error('notes requires --tag <git-tag>.');
  }

  const notes = extractReleaseNotes(cwd, tag, output);

  if (output === undefined) {
    process.stdout.write(`${notes}\n`);
  }
}

async function handleManifest(args: readonly string[], cwd: string) {
  let tag: string | undefined;
  let output: string | undefined;
  let check = false;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];

    if (token === undefined) {
      continue;
    }

    if (token === '--tag' || token.startsWith('--tag=')) {
      const parsed = readFlagValue(args, index, '--tag');

      tag = parsed.value;

      index += parsed.consumed;

      continue;
    }

    if (token === '--output' || token.startsWith('--output=')) {
      const parsed = readFlagValue(args, index, '--output');

      output = parsed.value;

      index += parsed.consumed;

      continue;
    }

    if (token === '--check') {
      check = true;

      continue;
    }

    throw new Error(`Unknown flag for manifest: ${token}`);
  }

  const serialized = await writeInquestMcpManifest({
    repoRoot: cwd,
    tag,
    outputPath: output,
    check,
  });

  if (check) {
    process.stdout.write(`Manifest OK (sha256: ${sha256Hex(serialized).slice(0, 12)})\n`);

    return;
  }

  if (output === undefined) {
    process.stdout.write(serialized);

    return;
  }

  process.stdout.write(
    `Wrote manifest to ${output} (sha256: ${sha256Hex(serialized).slice(0, 12)})\n`,
  );
}

function handleRelease(targetArg: string, args: readonly string[], cwd: string) {
  if (targetArg !== 'protocol' && targetArg !== 'mcp') {
    throw new Error(`Unknown target "${targetArg}". Expected protocol or mcp.`);
  }

  let bumpOrVersion: string | undefined;
  let preid: string | undefined;
  let dryRun = false;
  let verify = true;
  let allowEmpty = false;
  let allowBranch = false;
  let withMcp = false;
  let note: string | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];

    if (token === undefined) {
      continue;
    }

    if (token === '--preid' || token.startsWith('--preid=')) {
      const parsed = readFlagValue(args, index, '--preid');

      preid = parsed.value;

      index += parsed.consumed;

      continue;
    }

    if (token === '--note' || token.startsWith('--note=')) {
      const parsed = readFlagValue(args, index, '--note');

      note = parsed.value;

      index += parsed.consumed;

      continue;
    }

    if (token === '--dry-run') {
      dryRun = true;

      continue;
    }

    if (token === '--no-verify') {
      verify = false;

      continue;
    }

    if (token === '--allow-empty') {
      allowEmpty = true;

      continue;
    }

    if (token === '--allow-branch') {
      allowBranch = true;

      continue;
    }

    if (token === '--with-mcp') {
      withMcp = true;

      continue;
    }

    if (token.startsWith('--')) {
      throw new Error(`Unknown flag: ${token}`);
    }

    if (bumpOrVersion !== undefined) {
      throw new Error(`Unexpected positional argument: ${token}`);
    }

    bumpOrVersion = token;
  }

  const result = runRelease({
    cwd,
    targetKey: targetArg,
    bumpOrVersion,
    preid,
    dryRun,
    verify,
    allowEmpty,
    allowBranch,
    withMcp,
    note,
  });

  printReleaseResult(result, dryRun);

  if (!dryRun) {
    process.stdout.write('\nNext step: git push origin release --follow-tags\n');
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const first = argv[0];

  if (first === undefined || first === '--help' || first === '-h') {
    process.stdout.write(`${USAGE}\n`);

    return;
  }

  const rest = argv.slice(1);
  const cwd = process.cwd();

  if (first === 'verify-tag') {
    handleVerifyTag(rest, cwd);

    return;
  }

  if (first === 'notes') {
    handleNotes(rest, cwd);

    return;
  }

  if (first === 'manifest') {
    await handleManifest(rest, cwd);

    return;
  }

  handleRelease(first, rest, cwd);
}

try {
  await main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);

  process.stderr.write(`${message}\n`);

  process.exitCode = 1;
}
