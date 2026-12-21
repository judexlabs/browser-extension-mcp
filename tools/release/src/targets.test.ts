import { describe, expect, it } from 'vite-plus/test';
import { DEFAULT_BRANCH, RELEASE_TARGETS, resolveReleaseTarget } from './targets.ts';

describe('release targets', () => {
  it('uses release as the default branch', () => {
    expect(DEFAULT_BRANCH).toBe('release');
  });

  it('defines protocol and mcp release targets with expected paths and manifests', () => {
    expect(Object.keys(RELEASE_TARGETS).sort()).toEqual(['mcp', 'protocol']);

    expect(RELEASE_TARGETS.protocol).toEqual({
      key: 'protocol',
      packageName: '@judexlabs/inquest-protocol',
      packageDir: 'packages/protocol',
      changelogPath: 'packages/protocol/CHANGELOG.md',
      includePaths: ['packages/protocol/**'],
      extraManifests: [],
      isLatestGithubRelease: false,
    });

    expect(RELEASE_TARGETS.mcp).toEqual({
      key: 'mcp',
      packageName: '@judexlabs/inquest-mcp',
      packageDir: 'packages/mcp',
      changelogPath: 'packages/mcp/CHANGELOG.md',
      includePaths: [
        'packages/mcp/**',
        'plugins/inquest/**',
        '.claude-plugin/marketplace.json',
        '.agents/plugins/marketplace.json',
      ],
      extraManifests: [
        {
          path: 'plugins/inquest/.antigravity-plugin/plugin.json',
          jsonPath: ['version'],
        },
        {
          path: 'plugins/inquest/.claude-plugin/plugin.json',
          jsonPath: ['version'],
        },
        {
          path: 'plugins/inquest/.codex-plugin/plugin.json',
          jsonPath: ['version'],
        },
        {
          path: '.claude-plugin/marketplace.json',
          jsonPath: ['plugins', '0', 'version'],
        },
      ],
      isLatestGithubRelease: true,
    });
  });

  it('resolves targets by key or full package name and rejects unknown names', () => {
    expect(resolveReleaseTarget('protocol')).toBe(RELEASE_TARGETS.protocol);

    expect(resolveReleaseTarget('@judexlabs/inquest-protocol')).toBe(RELEASE_TARGETS.protocol);

    expect(resolveReleaseTarget('mcp')).toBe(RELEASE_TARGETS.mcp);

    expect(resolveReleaseTarget('@judexlabs/inquest-mcp')).toBe(RELEASE_TARGETS.mcp);
    expect(() => resolveReleaseTarget('unknown')).toThrow(/Unknown release target/);
  });
});
