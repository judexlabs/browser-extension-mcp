export interface ManifestTarget {
  path: string;
  jsonPath: readonly string[];
}

export interface ReleaseTarget {
  key: 'mcp';
  packageName: string;
  packageDir: string;
  changelogPath: string;
  includePaths: readonly string[];
  extraManifests: readonly ManifestTarget[];
  isLatestGithubRelease: boolean;
}

export const DEFAULT_BRANCH = 'release';

export const RELEASE_TARGETS: Readonly<Record<'mcp', ReleaseTarget>> = {
  mcp: {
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
  },
};

export function resolveReleaseTarget(keyOrPackageName: string) {
  const normalized = keyOrPackageName.trim();

  const target = Object.values(RELEASE_TARGETS).find(
    (candidate) => candidate.key === normalized || candidate.packageName === normalized,
  );

  if (target === undefined) {
    throw new Error(
      `Unknown release target: ${keyOrPackageName}. Expected mcp or @judexlabs/inquest-mcp.`,
    );
  }

  return target;
}
