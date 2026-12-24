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
  it('builds a complete manifest from built protocol and mcp tool registrations', async () => {
    const mcpPkg = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'packages/mcp/package.json'), 'utf8'),
    ) as { name: string; version: string };

    const protocolPkg = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'packages/protocol/package.json'), 'utf8'),
    ) as { name: string; version: string };

    const manifest = await buildInquestMcpManifest({ repoRoot: REPO_ROOT });

    const expectedTag = `${mcpPkg.name}@${mcpPkg.version}`;

    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.sourceId).toBe('inquest-mcp');
    expect(manifest.productId).toBe('inquest');
    expect(manifest.repo).toBe('judexlabs/inquest-mcp');
    expect(manifest.tag).toBe(expectedTag);

    expect(manifest.releaseUrl).toBe(
      `https://github.com/judexlabs/inquest-mcp/releases/tag/${expectedTag}`,
    );

    expect(manifest.changelogUrl).toBe(
      'https://github.com/judexlabs/inquest-mcp/blob/release/packages/mcp/CHANGELOG.md',
    );

    expect(manifest.artifacts).toEqual({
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
    });

    expect(manifest.rules).toHaveLength(22);
    expect(manifest.ruleGroups).toHaveLength(5);
    expect(manifest.seoGeoChecks).toHaveLength(17);
    expect(manifest.mcpTools).toHaveLength(16);
    expect(manifest.mcpTools.every((tool) => tool.name.startsWith('inquest_'))).toBe(true);
    expect(manifest.protocol.capabilities).toHaveLength(5);
    expect(manifest.protocol.errorCodes).toHaveLength(16);
    expect(manifest.protocol.errorCodes).toContain('PRO_REQUIRED');
    expect(manifest.protocol.bridgeProtocolVersion).toBe(2);
    expect(manifest.protocol.defaultBridgePort).toBe(17395);

    expect(manifest.protocol.wsCloseCodes).toEqual({
      authFailed: 4001,
      pairingLocked: 4002,
    });

    expect(manifest.protocol.runtimeExports).toContain('MCP_ERROR_CODES');
    expect(manifest.protocol.runtimeExports).toContain('RULE_CATALOG');
    expect(manifest.protocol.typeExports).toContain('Verdict');
    expect(manifest.protocol.typeExports).toContain('McpErrorCode');

    expect(manifest.install).toEqual({
      universalInstallUrl:
        'https://raw.githubusercontent.com/judexlabs/inquest-mcp/release/INSTALL.md',
      fallbackInstallUrl:
        'https://github.com/judexlabs/inquest-mcp/blob/release/INSTALL.md#4-pre-release--local-checkout-fallback-contributors',
      pluginPath: 'plugins/inquest',
    });

    const serialized = canonicalizeJson(manifest);

    for (const forbidden of FORBIDDEN_SUBSTRINGS) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it('derives changelogUrl from the release tag for protocol and mcp packages', async () => {
    const protocolManifest = await buildInquestMcpManifest({
      repoRoot: REPO_ROOT,
      tag: '@judexlabs/inquest-protocol@0.3.0',
    });

    expect(protocolManifest.changelogUrl).toBe(
      'https://github.com/judexlabs/inquest-mcp/blob/release/packages/protocol/CHANGELOG.md',
    );

    const mcpManifest = await buildInquestMcpManifest({
      repoRoot: REPO_ROOT,
      tag: '@judexlabs/inquest-mcp@0.3.0',
    });

    expect(mcpManifest.changelogUrl).toBe(
      'https://github.com/judexlabs/inquest-mcp/blob/release/packages/mcp/CHANGELOG.md',
    );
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
