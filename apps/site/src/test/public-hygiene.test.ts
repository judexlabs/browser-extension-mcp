import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const SITE_ROOT = path.resolve(import.meta.dirname, '..', '..');
const REPO_ROOT = path.resolve(SITE_ROOT, '..', '..');
const DIST_DIR = path.join(SITE_ROOT, 'dist', 'client');

const TEXT_EXTENSIONS = new Set([
  '',
  '.cjs',
  '.css',
  '.html',
  '.js',
  '.json',
  '.jsonc',
  '.jsx',
  '.md',
  '.mdx',
  '.mjs',
  '.svg',
  '.ts',
  '.tsx',
  '.txt',
  '.xml',
  '.yaml',
  '.yml',
]);

const SITE_CONFIG_FILES = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'wrangler.jsonc',
  'components.json',
] as const;

const HYGIENE_TOKENS = ['file:../', '/Users/', '/home/'] as const;

// WHY: Negative unit tests intentionally assert that /api/versions is absent.
const VERSION_ASSERTION_ALLOWLIST = new Set([
  'apps/site/src/components/shell/shell.test.tsx',
  'apps/site/src/server.test.ts',
]);

function loadSharedForbiddenTokens(): string[] {
  const source = fs.readFileSync(
    path.join(REPO_ROOT, 'packages/mcp/src/plugin-manifests.test.ts'),
    'utf8',
  );
  const match = source.match(/const forbiddenTokens = \[([\s\S]*?)\];/);

  if (match?.[1] === undefined) {
    throw new Error(
      'Could not locate forbiddenTokens list in packages/mcp/src/plugin-manifests.test.ts.',
    );
  }

  return [...match[1].matchAll(/'([^']+)'/g)]
    .map((entry) => entry[1] ?? '')
    .filter((token) => token.length > 0);
}

function walkFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const results: string[] = [];

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }

  return results.toSorted();
}

describe('dual licensing and public hygiene', () => {
  it('ships CC BY 4.0 in root LICENSE-DOCS', () => {
    const licenseDocs = fs.readFileSync(path.join(REPO_ROOT, 'LICENSE-DOCS'), 'utf8');

    expect(licenseDocs).toContain('Attribution 4.0 International');
  });

  it('reserves trademarks and cites MIT, CC BY 4.0, and OFL-1.1 in root NOTICE', () => {
    const notice = fs.readFileSync(path.join(REPO_ROOT, 'NOTICE'), 'utf8');

    expect(notice).toMatch(/trademarks?.*All rights in these marks\s+are reserved/is);
    expect(notice).toContain('MIT');
    expect(notice).toContain('CC BY 4.0');
    expect(notice).toContain('OFL-1.1');
  });

  it('contains zero relative parent deps, machine paths, or private repo tokens across apps/site and dist/client', () => {
    const sharedTokens = loadSharedForbiddenTokens();

    expect(sharedTokens.length).toBeGreaterThanOrEqual(11);
    const forbiddenTokens = [...HYGIENE_TOKENS, ...sharedTokens];

    const filesToScan = [
      ...['src', 'scripts', 'public'].flatMap((dir) => walkFiles(path.join(SITE_ROOT, dir))),
      ...SITE_CONFIG_FILES.map((name) => path.join(SITE_ROOT, name)),
      ...walkFiles(DIST_DIR),
    ].filter((file) => {
      const ext = path.extname(file);

      return TEXT_EXTENSIONS.has(ext) && (ext !== '' || path.basename(file) === '_headers');
    });

    const selfPath = path.resolve(import.meta.filename);
    const violations: string[] = [];

    for (const file of filesToScan) {
      const absPath = path.resolve(file);
      let content = fs.readFileSync(absPath, 'utf8');

      if (absPath === selfPath) {
        content = content.replace(/const HYGIENE_TOKENS = \[[\s\S]*?\] as const;/, '');
      }

      const rel = path.relative(REPO_ROOT, absPath).replaceAll(path.sep, '/');

      for (const token of forbiddenTokens) {
        if (content.includes(token)) {
          violations.push(`${rel}: contains forbidden token "${token}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('contains zero api/versions fetch or versions-provider references in apps/site/src', () => {
    const selfPath = path.resolve(import.meta.filename);
    const srcFiles = walkFiles(path.join(SITE_ROOT, 'src')).filter(
      (file) => path.resolve(file) !== selfPath,
    );
    const violations: string[] = [];

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(REPO_ROOT, file).replaceAll(path.sep, '/');

      if (VERSION_ASSERTION_ALLOWLIST.has(rel)) {
        continue;
      }

      if (content.includes('api/versions')) {
        violations.push(`${rel}: contains "api/versions"`);
      }

      if (content.includes('versions-provider')) {
        violations.push(`${rel}: contains "versions-provider"`);
      }
    }

    expect(violations).toEqual([]);
  });
});
