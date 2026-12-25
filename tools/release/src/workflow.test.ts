import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const CI_WORKFLOW_PATH = path.join(REPO_ROOT, '.github/workflows/ci.yml');
const RELEASE_WORKFLOW_PATH = path.join(REPO_ROOT, '.github/workflows/release.yml');
const TOKEN_ACTION_PIN = 'actions/create-github-app-token@acaece7d8da19e4b5d04e168913c70a76932682e';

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

function extractStepSection(jobYaml: string, stepName: string) {
  const lines = jobYaml.split('\n');
  const targetHeader = `      - name: ${stepName}`;
  const startIndex = lines.indexOf(targetHeader);

  if (startIndex === -1) {
    return '';
  }

  let endIndex = lines.length;

  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';

    if (/^ {6}-\s/.test(line)) {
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

describe('GitHub Actions workflows (inquest-mcp)', () => {
  it('checks docs manifest generation in ci.yml after building packages without run interpolation', () => {
    const ci = readWorkflow(CI_WORKFLOW_PATH);
    const buildIndex = ci.indexOf('run: pnpm build');
    const manifestCheckIndex = ci.indexOf('pnpm exec judex-release manifest --check');

    expect(buildIndex).toBeGreaterThan(-1);
    expect(manifestCheckIndex).toBeGreaterThan(buildIndex);

    for (const block of extractRunBlocks(ci)) {
      expect(block).not.toContain('${{');
    }
  });

  it('uploads docs-manifest.json and safely dispatches downstream sync in release.yml', () => {
    const release = readWorkflow(RELEASE_WORKFLOW_PATH);
    const publishJob = extractJobSection(release, 'publish');
    const githubReleaseJob = extractJobSection(release, 'github-release');

    expect(release).toContain("'@judexlabs/inquest-protocol@*'");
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

    const tokenActionIndex = githubReleaseJob.indexOf(`uses: ${TOKEN_ACTION_PIN}`);
    const dispatchIndex = githubReleaseJob.indexOf('upstream-manifest-updated');

    expect(installIndex).toBeGreaterThan(-1);
    expect(buildIndex).toBeGreaterThan(installIndex);
    expect(manifestIndex).toBeGreaterThan(buildIndex);
    expect(releaseCreateIndex).toBeGreaterThan(-1);
    expect(uploadIndex).toBeGreaterThan(releaseCreateIndex);
    expect(uploadIndex).toBeGreaterThan(manifestIndex);
    expect(tokenActionIndex).toBeGreaterThan(uploadIndex);
    expect(dispatchIndex).toBeGreaterThan(tokenActionIndex);

    const mintStep = extractStepSection(
      githubReleaseJob,
      'Mint GitHub App token for downstream docs sync',
    );

    const dispatchStep = extractStepSection(githubReleaseJob, 'Dispatch downstream docs sync');

    expect(mintStep).not.toBe('');
    expect(dispatchStep).not.toBe('');

    expect(mintStep).toMatch(
      /^ {8}if: needs\.publish\.outputs\.is_prerelease == 'false' && vars\.DOCS_SYNC_APP_ID != ''$/m,
    );

    expect(mintStep).toContain('continue-on-error: true');
    expect(mintStep).toContain('app-id: ${{ vars.DOCS_SYNC_APP_ID }}');
    expect(mintStep).toContain('private-key: ${{ secrets.DOCS_SYNC_APP_PRIVATE_KEY }}');
    expect(mintStep).toContain('owner: judexlabs');
    expect(mintStep).toContain("repositories: 'website'");
    expect(mintStep).not.toContain('docs,website');
    expect(mintStep).toContain('permission-contents: write');

    expect(dispatchStep).toMatch(/^ {8}if: needs\.publish\.outputs\.is_prerelease == 'false'$/m);
    expect(dispatchStep).toContain('SOURCE_ID: inquest-mcp');
    expect(dispatchStep).toContain('REPO: judexlabs/inquest-mcp');
    expect(dispatchStep).toContain('ASSET_NAME: docs-manifest.json');
    expect(dispatchStep).not.toContain('CHANGELOG_URL: https://');
    expect(dispatchStep).toContain('@judexlabs/inquest-protocol@*)');

    expect(dispatchStep).toContain(
      'CHANGELOG_URL="https://github.com/judexlabs/inquest-mcp/blob/release/packages/protocol/CHANGELOG.md"',
    );

    expect(dispatchStep).toContain(
      'CHANGELOG_URL="https://github.com/judexlabs/inquest-mcp/blob/release/packages/mcp/CHANGELOG.md"',
    );

    expect(dispatchStep).toContain('export CHANGELOG_URL');

    expect(dispatchStep).toContain(
      'RELEASE_URL: https://github.com/judexlabs/inquest-mcp/releases/tag/${{ github.ref_name }}',
    );

    expect(dispatchStep).not.toContain('for TARGET_REPO');

    expect(dispatchStep).toContain('https://api.github.com/repos/judexlabs/website/dispatches');

    expect(dispatchStep).toContain('::warning::');
  });
});
