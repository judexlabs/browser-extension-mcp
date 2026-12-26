import { existsSync } from 'node:fs';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildLlmsFull, buildLlmsIndex, loadEnglishLlmsRecords } from '../src/lib/llms.ts';
import { buildSitemapXml } from '../src/lib/sitemap.ts';

const CLIENT_DIR = path.resolve('dist/client');

async function normalizeNotFoundPage() {
  const nestedDir = path.join(CLIENT_DIR, '404');
  const nestedIndex = path.join(nestedDir, 'index.html');
  const flatTarget = path.join(CLIENT_DIR, '404.html');

  if (existsSync(nestedIndex)) {
    await copyFile(nestedIndex, flatTarget);
    await rm(nestedDir, { recursive: true, force: true });
  }
}

async function writeStaticFile(relativePath, content) {
  const targetPath = path.resolve(CLIENT_DIR, relativePath);

  if (!targetPath.startsWith(`${CLIENT_DIR}${path.sep}`)) {
    throw new Error(`Refusing to write outside dist/client/: ${relativePath}`);
  }

  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, content, 'utf8');
}

async function buildStaticEndpoints() {
  if (!existsSync(CLIENT_DIR)) {
    throw new Error(`Missing build output directory: ${CLIENT_DIR}`);
  }

  await normalizeNotFoundPage();

  const records = loadEnglishLlmsRecords();

  await writeStaticFile('llms.txt', buildLlmsIndex(records));
  await writeStaticFile('llms-full.txt', buildLlmsFull(records));
  await writeStaticFile('sitemap.xml', buildSitemapXml());
}

await buildStaticEndpoints();
