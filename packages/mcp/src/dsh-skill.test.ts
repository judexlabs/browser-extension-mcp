import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { parseSkillFrontmatter } from './dsh-skill.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const SOURCE_SKILL_DIR = path.join(REPO_ROOT, 'plugins', 'inquest', 'skills', 'inquest');
const SOURCE_SKILL_MD = path.join(SOURCE_SKILL_DIR, 'SKILL.md');
const SOURCE_REFS_DIR = path.join(SOURCE_SKILL_DIR, 'references');
const BUILT_DSH_SKILL_PATH = path.resolve(import.meta.dirname, '..', 'dist', 'dsh-skill.js');

const BUILT_SKILL_MD_PATH = path.resolve(
  import.meta.dirname,
  '..',
  'dist',
  'skills',
  'inquest',
  'SKILL.md',
);

const BUILT_ICON_PATH = path.resolve(import.meta.dirname, '..', 'dist', 'icon.svg');

const REFERENCE_FILES = [
  'audit-loop.md',
  'probe-handoff.md',
  'setup-troubleshooting.md',
  'theme-sandbox.md',
] as const;

interface BuiltSkillCandidate {
  name: string;
  description: string;
  invocation: { modelInvocable: boolean; userInvocable: boolean };
  provider: string;
  source: string;
  rank: number;
  locator: unknown;
  resourceBase: { kind: string; path: string };
}

interface BuiltSkillDocument {
  name: string;
  description: string;
  invocation: { modelInvocable: boolean; userInvocable: boolean };
  provider: string;
  source: string;
  resourceBase: { kind: string; path: string };
  content: string;
}

interface BuiltSkillProvider {
  name: string;
  list: () => Promise<BuiltSkillCandidate[]>;
  get: (candidate: BuiltSkillCandidate) => Promise<BuiltSkillDocument>;
}

interface BuiltDshSkillModule {
  name: string;
  inject: string[];
  apply: (ctx: {
    skills: { registerProvider: (factory: () => BuiltSkillProvider) => void };
  }) => void;
}

describe('parseSkillFrontmatter', () => {
  it('parses folded scalar (>-) and strips frontmatter', () => {
    const raw = [
      '---',
      'name: inquest',
      'description: >-',
      '  First line of',
      '  folded text.',
      '---',
      '',
      '# Body Heading',
    ].join('\n');

    expect(parseSkillFrontmatter(raw)).toEqual({
      description: 'First line of folded text.',
      content: '# Body Heading',
    });
  });

  it('parses literal scalar (|) while preserving line breaks', () => {
    const raw = [
      '---',
      'name: inquest',
      'description: |',
      '  Line one.',
      '  Line two.',
      '---',
      '',
      'Content here.',
    ].join('\n');

    expect(parseSkillFrontmatter(raw)).toEqual({
      description: 'Line one.\nLine two.',
      content: 'Content here.',
    });
  });

  it('parses single-line quoted and unquoted description values', () => {
    expect(
      parseSkillFrontmatter('---\nname: inquest\ndescription: "Quoted \\"value\\""\n---\nBody'),
    ).toEqual({
      description: 'Quoted "value"',
      content: 'Body',
    });

    expect(
      parseSkillFrontmatter("---\nname: inquest\ndescription: 'Single ''quoted'''\n---\nBody"),
    ).toEqual({
      description: "Single 'quoted'",
      content: 'Body',
    });

    expect(
      parseSkillFrontmatter('---\nname: inquest\ndescription: Plain description\n---\nBody'),
    ).toEqual({
      description: 'Plain description',
      content: 'Body',
    });
  });

  it('handles CRLF line endings and ignores extra frontmatter keys', () => {
    const raw = [
      '---',
      'name: inquest',
      'license: MIT',
      'description: >-',
      '  CRLF folded',
      '  description.',
      'compatibility: chrome',
      'tags:',
      '  - audit',
      '---',
      '',
      '# Inquest',
      'Body line',
    ].join('\r\n');

    expect(parseSkillFrontmatter(raw)).toEqual({
      description: 'CRLF folded description.',
      content: '# Inquest\r\nBody line',
    });
  });

  it('returns empty description and original input when frontmatter is absent', () => {
    const raw = '# Plain Markdown\n\nNo frontmatter here.';

    expect(parseSkillFrontmatter(raw)).toEqual({
      description: '',
      content: raw,
    });
  });
});

describe('built dist/dsh-skill.js Cordis plugin', () => {
  it('registers the bundled inquest skill provider matching the DSH 0.3.0-rc.4 contract', async () => {
    const mod = (await import(pathToFileURL(BUILT_DSH_SKILL_PATH).href)) as BuiltDshSkillModule;

    expect(mod.name).toBe('inquest-skill');
    expect(mod.inject).toEqual(['skills']);

    const registeredFactories: Array<() => BuiltSkillProvider> = [];

    mod.apply({
      skills: {
        registerProvider(factory) {
          registeredFactories.push(factory);
        },
      },
    });

    expect(registeredFactories).toHaveLength(1);

    const provider = registeredFactories[0]!();

    expect(provider.name).toBe('inquest');

    const candidates = await provider.list();

    expect(candidates).toHaveLength(1);

    const candidate = candidates[0]!;

    const [sourceRaw, bundledSkillRaw, iconRaw] = await Promise.all([
      fs.readFile(SOURCE_SKILL_MD, 'utf8'),
      fs.readFile(BUILT_SKILL_MD_PATH, 'utf8'),
      fs.readFile(BUILT_ICON_PATH, 'utf8'),
    ]);

    expect(bundledSkillRaw).toBe(sourceRaw);
    expect(iconRaw).toContain('<svg');

    const expectedParsed = parseSkillFrontmatter(sourceRaw);

    expect(candidate.name).toBe('inquest');
    expect(candidate.provider).toBe('inquest');
    expect(candidate.source).toBe('bundled');
    expect(candidate.rank).toBe(600);
    expect(candidate.invocation).toEqual({ modelInvocable: true, userInvocable: true });
    expect(candidate.description).toBe(expectedParsed.description);
    expect(candidate.description.length).toBeGreaterThan(0);
    expect(candidate.locator).toBeInstanceOf(URL);
    expect(candidate.resourceBase.kind).toBe('directory');

    const doc = await provider.get(candidate);

    expect(doc).toEqual({
      name: 'inquest',
      description: expectedParsed.description,
      invocation: { modelInvocable: true, userInvocable: true },
      provider: 'inquest',
      source: 'bundled',
      resourceBase: candidate.resourceBase,
      content: expectedParsed.content,
    });

    for (const fileName of REFERENCE_FILES) {
      const [bundledBytes, sourceBytes] = await Promise.all([
        fs.readFile(path.join(candidate.resourceBase.path, 'references', fileName)),
        fs.readFile(path.join(SOURCE_REFS_DIR, fileName)),
      ]);

      expect(bundledBytes.equals(sourceBytes)).toBe(true);
    }
  });
});
