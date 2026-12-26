import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite-plus';

const PACKAGE_ROOT = import.meta.dirname;
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '..', '..');
const SKILL_SOURCE_DIR = path.join(REPO_ROOT, 'plugins', 'inquest', 'skills', 'inquest');
const SKILL_DEST_DIR = path.join(PACKAGE_ROOT, 'dist', 'skills', 'inquest');
const LOGO_SOURCE_PATH = path.join(REPO_ROOT, 'plugins', 'inquest', 'assets', 'logo.svg');
const LOGO_DEST_PATH = path.join(PACKAGE_ROOT, 'dist', 'icon.svg');
const BOOTSTRAP_TOOLS_SOURCE_PATH = path.join(PACKAGE_ROOT, 'src', 'bootstrap-tools.json');
const BOOTSTRAP_TOOLS_DEST_PATH = path.join(PACKAGE_ROOT, 'dist', 'bootstrap-tools.json');

function assertSourceExists(targetPath: string, expectedType: 'directory' | 'file') {
  if (!fs.existsSync(targetPath)) {
    throw new Error(`Missing required bundle asset: ${targetPath}`);
  }

  const stats = fs.statSync(targetPath);

  if (expectedType === 'directory' && !stats.isDirectory()) {
    throw new Error(`Expected directory for bundle asset: ${targetPath}`);
  }

  if (expectedType === 'file' && !stats.isFile()) {
    throw new Error(`Expected file for bundle asset: ${targetPath}`);
  }
}

function syncBundleAssets() {
  assertSourceExists(SKILL_SOURCE_DIR, 'directory');

  assertSourceExists(LOGO_SOURCE_PATH, 'file');

  assertSourceExists(BOOTSTRAP_TOOLS_SOURCE_PATH, 'file');

  fs.rmSync(SKILL_DEST_DIR, { recursive: true, force: true });

  fs.mkdirSync(path.dirname(SKILL_DEST_DIR), { recursive: true });

  fs.cpSync(SKILL_SOURCE_DIR, SKILL_DEST_DIR, { recursive: true });

  fs.mkdirSync(path.dirname(LOGO_DEST_PATH), { recursive: true });

  fs.copyFileSync(LOGO_SOURCE_PATH, LOGO_DEST_PATH);

  fs.copyFileSync(BOOTSTRAP_TOOLS_SOURCE_PATH, BOOTSTRAP_TOOLS_DEST_PATH);
}

export default defineConfig({
  pack: {
    entry: ['src/cli.ts', 'src/dsh-skill.ts'],
    format: ['esm'],
    platform: 'node',
    target: 'node22',
    outDir: 'dist',
    clean: true,
    fixedExtension: false,
    hooks: {
      'build:done'() {
        syncBundleAssets();
      },
    },
  },
});
