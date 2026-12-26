import { describe, expect, it } from 'vite-plus/test';
import { DEFAULT_BRANCH, RELEASE_TARGETS, resolveReleaseTarget } from './targets.ts';

describe('release targets', () => {
  it('uses release as the default branch', () => {
    expect(DEFAULT_BRANCH).toBe('release');
  });

  it('defines only the mcp release target with expected paths and manifests', () => {
    expect(Object.keys(RELEASE_TARGETS).sort()).toEqual(['mcp']);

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

  it('resolves mcp by key or full package name and rejects protocol or unknown names', () => {
    expect(resolveReleaseTarget('mcp')).toBe(RELEASE_TARGETS.mcp);

    expect(resolveReleaseTarget('@judexlabs/inquest-mcp')).toBe(RELEASE_TARGETS.mcp);
    expect(() => resolveReleaseTarget('protocol')).toThrow(/Unknown release target/);
    expect(() => resolveReleaseTarget('@judexlabs/inquest-protocol')).toThrow(
      /Unknown release target/,
    );
    expect(() => resolveReleaseTarget('unknown')).toThrow(/Unknown release target/);
  });
});
