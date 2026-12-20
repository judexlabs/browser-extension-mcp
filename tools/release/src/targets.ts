export interface ManifestTarget {
  path: string;
  jsonPath: readonly string[];
}

export interface ReleaseTarget {
  key: 'protocol' | 'mcp';
  packageName: string;
  packageDir: string;
  changelogPath: string;
  includePaths: readonly string[];
  extraManifests: readonly ManifestTarget[];
  isLatestGithubRelease: boolean;
}

export const DEFAULT_BRANCH = 'release';

export const RELEASE_TARGETS: Readonly<Record<'protocol' | 'mcp', ReleaseTarget>> = {
  protocol: {
    key: 'protocol',
    packageName: '@judexlabs/browser-extension-protocol',
    packageDir: 'packages/protocol',
    changelogPath: 'packages/protocol/CHANGELOG.md',
    includePaths: ['packages/protocol/**'],
    extraManifests: [],
    isLatestGithubRelease: false,
  },
  mcp: {
    key: 'mcp',
    packageName: '@judexlabs/browser-extension-mcp',
    packageDir: 'packages/mcp',
    changelogPath: 'packages/mcp/CHANGELOG.md',
    includePaths: [
      'packages/mcp/**',
      'plugins/judex/**',
      '.claude-plugin/marketplace.json',
      '.agents/plugins/marketplace.json',
    ],
    extraManifests: [
      {
        path: 'plugins/judex/.antigravity-plugin/plugin.json',
        jsonPath: ['version'],
      },
      {
        path: 'plugins/judex/.claude-plugin/plugin.json',
        jsonPath: ['version'],
      },
      {
        path: 'plugins/judex/.codex-plugin/plugin.json',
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
    throw new Error(`Unknown release target: ${keyOrPackageName}. Expected protocol or mcp.`);
  }

  return target;
}
