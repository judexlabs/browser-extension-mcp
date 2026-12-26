import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { canonicalizeJson, sha256Hex } from './canonical.ts';
import { buildInquestMcpManifest, writeInquestMcpManifest } from './manifest.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

const FORBIDDEN_SUBSTRINGS = [
  ['', 'Users', ''].join('/'),
  ['', 'home', ''].join('/'),
  'file:..' + '/',
  ['apps', 'extension'].join('/'),
  ['packages', 'core'].join('/'),
] as const;

describe('canonical JSON and sha256 helpers', () => {
  it('sorts object keys recursively, preserves array order, omits undefined values, and ends with newline', () => {
    const left = canonicalizeJson({ b: 1, a: { d: 2, c: 3 } });
    const right = canonicalizeJson({ a: { c: 3, d: 2 }, b: 1 });

    expect(left).toBe(right);
    expect(left.endsWith('\n')).toBe(true);
    expect(left).toBe('{\n  "a": {\n    "c": 3,\n    "d": 2\n  },\n  "b": 1\n}\n');

    const withArraysAndUndefined = canonicalizeJson({
      list: [{ z: 1, a: 2 }, 'first', 3],
      kept: true,
      dropped: undefined,
    });

    expect(withArraysAndUndefined).toBe(
      '{\n  "kept": true,\n  "list": [\n    {\n      "a": 2,\n      "z": 1\n    },\n    "first",\n    3\n  ]\n}\n',
    );
  });

  it('computes deterministic lowercase hex sha256 digests', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');

    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('InquestMcpManifestV1 generator', () => {
  it('builds a slim relay manifest from mcp package metadata and v3 wire constants', async () => {
    const mcpPkg = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'packages/mcp/package.json'), 'utf8'),
    ) as { name: string; version: string };

    const manifest = await buildInquestMcpManifest({ repoRoot: REPO_ROOT });

    const expectedTag = `${mcpPkg.name}@${mcpPkg.version}`;

    expect(manifest).toEqual({
      schemaVersion: 1,
      sourceId: 'inquest-mcp',
      productId: 'inquest',
      repo: 'judexlabs/inquest',
      tag: expectedTag,
      releaseUrl: `https://github.com/judexlabs/inquest/releases/tag/${expectedTag}`,
      changelogUrl: 'https://github.com/judexlabs/inquest/blob/release/packages/mcp/CHANGELOG.md',
      artifacts: {
        mcp: {
          name: mcpPkg.name,
          version: mcpPkg.version,
          registry: 'npm',
          status: 'published',
        },
      },
      relay: {
        bridgeProtocolVersion: 3,
        defaultBridgePort: 17395,
        wsCloseCodes: {
          authFailed: 4001,
          pairingLocked: 4002,
          protocolMismatch: 4003,
        },
        transport: 'jsonrpc-2.0',
        toolsCacheMaxBytes: 262_144,
      },
      install: {
        universalInstallUrl:
          'https://raw.githubusercontent.com/judexlabs/inquest/release/INSTALL.md',
        fallbackInstallUrl:
          'https://github.com/judexlabs/inquest/blob/release/INSTALL.md#4-pre-release--local-checkout-fallback-contributors',
        pluginPath: 'plugins/inquest',
      },
    });

    const serialized = canonicalizeJson(manifest);

    expect(serialized).not.toContain('@judexlabs/inquest-protocol');

    for (const forbidden of FORBIDDEN_SUBSTRINGS) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it('derives releaseUrl and changelogUrl for mcp tags and rejects non-mcp tags', async () => {
    const mcpManifest = await buildInquestMcpManifest({
      repoRoot: REPO_ROOT,
      tag: '@judexlabs/inquest-mcp@0.3.0',
    });

    expect(mcpManifest.releaseUrl).toBe(
      'https://github.com/judexlabs/inquest/releases/tag/@judexlabs/inquest-mcp@0.3.0',
    );

    expect(mcpManifest.changelogUrl).toBe(
      'https://github.com/judexlabs/inquest/blob/release/packages/mcp/CHANGELOG.md',
    );

    await expect(
      buildInquestMcpManifest({
        repoRoot: REPO_ROOT,
        tag: '@judexlabs/inquest-protocol@0.3.0',
      }),
    ).rejects.toThrow(/Unsupported release tag|@judexlabs\/inquest-mcp/);
  });

  it('supports check mode without writing and detects drift when outputPath is supplied', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'inquest-manifest-test-'));

    try {
      const checkedJson = await writeInquestMcpManifest({ repoRoot: REPO_ROOT, check: true });

      const missingOut = path.join(tempDir, 'never-written.json');

      expect(checkedJson.endsWith('\n')).toBe(true);
      expect(fs.existsSync(missingOut)).toBe(false);

      const writtenJson = await writeInquestMcpManifest({
        repoRoot: REPO_ROOT,
        outputPath: missingOut,
      });

      expect(writtenJson).toBe(checkedJson);
      expect(fs.readFileSync(missingOut, 'utf8')).toBe(checkedJson);

      await expect(
        writeInquestMcpManifest({
          repoRoot: REPO_ROOT,
          outputPath: missingOut,
          check: true,
        }),
      ).resolves.toBe(checkedJson);

      fs.writeFileSync(missingOut, '{"drifted": true}\n', 'utf8');

      await expect(
        writeInquestMcpManifest({
          repoRoot: REPO_ROOT,
          outputPath: missingOut,
          check: true,
        }),
      ).rejects.toThrow(/drift|mismatch/i);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
