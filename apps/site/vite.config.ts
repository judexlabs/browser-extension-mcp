import path from 'node:path';
import { cloudflare } from '@cloudflare/vite-plugin';
import remandLintAll from '@judexlabs/remand-lint/oxlint/all' with { type: 'json' };
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vite-plus';

const sharedIgnorePatterns = [
  'dist/**',
  '.tanstack/**',
  '.wrangler/**',
  'src/routeTree.gen.ts',
  'src/components/ui/**',
  'components.json',
  'src/content/docs/**/*.mdx',
];

const srcAlias = {
  '@': path.resolve(import.meta.dirname, 'src'),
};

const isVitest = process.env['VITEST'] === 'true';

export default defineConfig({
  plugins: isVitest
    ? [viteReact()]
    : [
        cloudflare({ viteEnvironment: { name: 'ssr' } }),
        tanstackStart(),
        viteReact(),
        tailwindcss(),
      ],
  resolve: {
    tsconfigPaths: true,
    alias: srcAlias,
  },
  fmt: {
    singleQuote: true,
    semi: true,
    sortPackageJson: true,
    ignorePatterns: [...sharedIgnorePatterns, 'src/data/inquest-extension.json'],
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
    ignorePatterns: sharedIgnorePatterns,
  },
  staged: {
    '*.{ts,tsx,js,jsx,mjs,json}': 'vp check --fix',
  },
  test: {
    passWithNoTests: true,
    projects: [
      {
        resolve: {
          alias: srcAlias,
        },
        test: {
          name: 'unit',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: ['src/test/**', 'node_modules/**'],
        },
      },
      {
        resolve: {
          alias: srcAlias,
        },
        test: {
          name: 'contracts',
          environment: 'node',
          include: ['src/test/**/*.test.ts'],
        },
      },
    ],
  },
});
