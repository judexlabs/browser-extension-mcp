import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const CI_WORKFLOW_PATH = path.join(REPO_ROOT, '.github/workflows/ci.yml');
const RELEASE_WORKFLOW_PATH = path.join(REPO_ROOT, '.github/workflows/release.yml');

function readWorkflow(filePath: string) {
  return fs.readFileSync(filePath, 'utf8');
}

function extractJobSection(yaml: string, jobId: string) {
  const lines = yaml.split('\n');
  const targetHeader = `  ${jobId}:`;
  const startIndex = lines.indexOf(targetHeader);

  if (startIndex === -1) {
    return '';
  }

  let endIndex = lines.length;

  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';

    if (/^ {2}[A-Za-z0-9_-]+:$/.test(line) || /^\S/.test(line)) {
      endIndex = index;

      break;
    }
  }

  return lines.slice(startIndex, endIndex).join('\n');
}

function extractRunBlocks(yaml: string) {
  const lines = yaml.split('\n');
  const blocks: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const match = /^(\s*)(?:-\s+)?run:\s*(.*)$/.exec(line);

    if (match === null) {
      continue;
    }

    const baseIndent = (match[1] ?? '').length;
    const inlineValue = (match[2] ?? '').trim();

    if (inlineValue.length > 0 && !/^[|>][+-]?$/.test(inlineValue)) {
      blocks.push(inlineValue);

      continue;
    }

    const blockLines: string[] = [];

    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const nextLine = lines[cursor] ?? '';

      if (nextLine.trim().length === 0) {
        blockLines.push(nextLine);

        continue;
      }

      const nextIndent = nextLine.match(/^\s*/)?.[0].length ?? 0;

      if (nextIndent <= baseIndent) {
        index = cursor - 1;

        break;
      }

      blockLines.push(nextLine);

      if (cursor === lines.length - 1) {
        index = cursor;
      }
    }

    blocks.push(blockLines.join('\n'));
  }

  return blocks;
}

describe('GitHub Actions workflows (inquest)', () => {
  it('checks docs manifest generation and packs only inquest-mcp in ci.yml', () => {
    const ci = readWorkflow(CI_WORKFLOW_PATH);
    const buildIndex = ci.indexOf('run: pnpm build');
    const manifestCheckIndex = ci.indexOf('pnpm exec judex-release manifest --check');

    expect(buildIndex).toBeGreaterThan(-1);
    expect(manifestCheckIndex).toBeGreaterThan(buildIndex);
    expect(ci).toContain('pnpm --filter @judexlabs/inquest-mcp pack --dry-run');
    expect(ci).not.toContain('@judexlabs/inquest-protocol');

    for (const block of extractRunBlocks(ci)) {
      expect(block).not.toContain('${{');
    }
  });

  it('triggers only on inquest-mcp tags, uploads docs-manifest.json, and omits retired docs-sync dispatch in release.yml', () => {
    const release = readWorkflow(RELEASE_WORKFLOW_PATH);
    const publishJob = extractJobSection(release, 'publish');
    const githubReleaseJob = extractJobSection(release, 'github-release');

    expect(release).not.toContain('@judexlabs/inquest-protocol@*');
    expect(release).toContain("'@judexlabs/inquest-mcp@*'");
    expect(publishJob).toContain("NODE_AUTH_TOKEN: ''");
    expect(githubReleaseJob).not.toBe('');

    const runBlocks = extractRunBlocks(release);

    expect(runBlocks.length).toBeGreaterThan(0);

    for (const block of runBlocks) {
      expect(block).not.toContain('${{');
    }

    const installIndex = githubReleaseJob.indexOf('pnpm install --frozen-lockfile');
    const buildIndex = githubReleaseJob.indexOf('pnpm build');

    const manifestIndex = githubReleaseJob.indexOf(
      'pnpm exec judex-release manifest --tag "${TAG}" --output docs-manifest.json',
    );

    const releaseCreateIndex = githubReleaseJob.indexOf('gh release create "${TAG}"');

    const uploadIndex = githubReleaseJob.indexOf(
      'gh release upload "${TAG}" docs-manifest.json --clobber',
    );

    expect(installIndex).toBeGreaterThan(-1);
    expect(buildIndex).toBeGreaterThan(installIndex);
    expect(manifestIndex).toBeGreaterThan(buildIndex);
    expect(releaseCreateIndex).toBeGreaterThan(-1);
    expect(uploadIndex).toBeGreaterThan(releaseCreateIndex);
    expect(uploadIndex).toBeGreaterThan(manifestIndex);

    expect(release).not.toContain('DOCS_SYNC_APP_ID');
    expect(release).not.toContain('DOCS_SYNC_APP_PRIVATE_KEY');
    expect(release).not.toContain('upstream-manifest-updated');
  });
});
