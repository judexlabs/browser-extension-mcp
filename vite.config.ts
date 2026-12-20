import landminesAll from '@interfere/landmines/configs/all.json' with { type: 'json' };
import { defineConfig, type UserConfig } from 'vite-plus';

const ignorePatterns = ['dist/**'];

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: true,
    sortPackageJson: true,
    ignorePatterns,
  },
  lint: {
    extends: [landminesAll as NonNullable<UserConfig['lint']>],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      'landmines/package-scripts': ['warn', { names: ['prepack'] }],
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    ignorePatterns,
  },
  test: {
    projects: [
      {
        test: {
          name: 'protocol',
          environment: 'jsdom',
          include: ['packages/protocol/**/*.test.ts'],
        },
      },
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
