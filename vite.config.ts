import remandLintAll from '@judexlabs/remand-lint/oxlint/all' with { type: 'json' };
import { defineConfig, type UserConfig } from 'vite-plus';

const ignorePatterns = [
  'dist/**',
  'apps/site/dist/**',
  'apps/site/.tanstack/**',
  'apps/site/.wrangler/**',
  'apps/site/src/routeTree.gen.ts',
  'apps/site/src/components/ui/**',
  'apps/site/components.json',
  'apps/site/src/content/docs/**/*.mdx',
];

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: true,
    sortPackageJson: true,
    ignorePatterns: [...ignorePatterns, 'apps/site/src/data/inquest-extension.json'],
  },
  lint: {
    extends: [remandLintAll as NonNullable<UserConfig['lint']>],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    ignorePatterns,
  },
  staged: {
    '*.{ts,tsx,js,jsx,mjs,json}': 'vp check --fix',
  },
  test: {
    projects: [
      {
        test: {
          name: 'mcp',
          environment: 'node',
          include: ['packages/mcp/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'release-tool',
          environment: 'node',
          include: ['tools/release/src/**/*.test.ts'],
        },
      },
    ],
    coverage: {
      reporter: ['text', 'html'],
    },
  },
});
