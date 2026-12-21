import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

interface DshSkillResourceBase {
  kind: 'directory';
  path: string;
}

interface DshSkillCandidate {
  name: string;
  description: string;
  invocation: { modelInvocable: boolean; userInvocable: boolean };
  provider: string;
  source: 'bundled';
  rank: number;
  resourceBase: DshSkillResourceBase;
  locator: URL;
}

interface DshSkillDocument {
  name: string;
  description: string;
  invocation: { modelInvocable: boolean; userInvocable: boolean };
  provider: string;
  source: 'bundled';
  resourceBase: DshSkillResourceBase;
  content: string;
}

interface DshSkillProvider {
  name: string;
  list: () => Promise<DshSkillCandidate[]>;
  get: (candidate: DshSkillCandidate) => Promise<DshSkillDocument>;
}

interface DshSkillContext {
  skills: {
    registerProvider: (factory: () => DshSkillProvider) => void;
  };
}

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const BUNDLED_SKILL_RANK = 600;
const SKILL_BODY_URL = new URL('./skills/inquest/SKILL.md', import.meta.url);
const SKILL_RESOURCE_DIR = fileURLToPath(new URL('./skills/inquest/', import.meta.url));

function collectBlockScalarLines(lines: readonly string[], startIndex: number) {
  const block: string[] = [];

  for (let index = startIndex; index < lines.length; index += 1) {
    const line = lines[index] ?? '';

    if (line.trim().length === 0) {
      block.push('');

      continue;
    }

    if (!/^[ \t]+/.test(line)) {
      break;
    }

    block.push(line);
  }

  while (block.length > 0 && block[block.length - 1] === '') {
    block.pop();
  }

  return block;
}

function dedentBlockLines(block: readonly string[]) {
  let minIndent = Number.POSITIVE_INFINITY;

  for (const line of block) {
    if (line.length === 0) {
      continue;
    }

    const leading = /^[ \t]*/.exec(line)?.[0].length ?? 0;

    if (leading < minIndent) {
      minIndent = leading;
    }
  }

  if (!Number.isFinite(minIndent)) {
    return [];
  }

  return block.map((line) => (line.length === 0 ? '' : line.slice(minIndent)));
}

function foldBlockLines(lines: readonly string[]) {
  const paragraphs: string[] = [];
  let current: string[] = [];

  for (const line of lines) {
    if (line.length === 0) {
      if (current.length > 0) {
        paragraphs.push(current.join(' '));

        current = [];
      }

      continue;
    }

    current.push(line.trim());
  }

  if (current.length > 0) {
    paragraphs.push(current.join(' '));
  }

  return paragraphs.join('\n\n').trim();
}

function parseSingleLineScalar(rawValue: string) {
  const trimmed = rawValue.trim();

  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\(["\\nt])/g, (_match, escaped: string) => {
      if (escaped === 'n') {
        return '\n';
      }

      if (escaped === 't') {
        return '\t';
      }

      return escaped;
    });
  }

  if (trimmed.length >= 2 && trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }

  return trimmed;
}

function parseDescriptionField(frontmatter: string) {
  const lines = frontmatter.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const match = /^description:\s*(.*)$/.exec(lines[index] ?? '');

    if (match === null) {
      continue;
    }

    const value = (match[1] ?? '').trim();

    if (value === '>-' || value === '>' || value === '|-' || value === '|') {
      const dedented = dedentBlockLines(collectBlockScalarLines(lines, index + 1));

      return value.startsWith('>') ? foldBlockLines(dedented) : dedented.join('\n').trimEnd();
    }

    return parseSingleLineScalar(value);
  }

  return '';
}

export function parseSkillFrontmatter(raw: string) {
  const match = FRONTMATTER_PATTERN.exec(raw);

  if (match === null) {
    return { description: '', content: raw };
  }

  const description = parseDescriptionField(match[1] ?? '');
  const content = raw.slice(match[0].length).replace(/^(?:\r?\n)+/, '');

  return { description, content };
}

export const name = 'inquest-skill';

export const inject = ['skills'];

export function apply(ctx: DshSkillContext) {
  const provider: DshSkillProvider = {
    name: 'inquest',
    async list() {
      const raw = await readFile(SKILL_BODY_URL, 'utf8');

      const { description } = parseSkillFrontmatter(raw);

      return [
        {
          name: 'inquest',
          description,
          invocation: { modelInvocable: true, userInvocable: true },
          provider: 'inquest',
          source: 'bundled',
          rank: BUNDLED_SKILL_RANK,
          resourceBase: { kind: 'directory', path: SKILL_RESOURCE_DIR },
          locator: SKILL_BODY_URL,
        },
      ];
    },
    async get(candidate) {
      const raw = await readFile(SKILL_BODY_URL, 'utf8');

      const { description, content } = parseSkillFrontmatter(raw);

      return {
        name: candidate.name,
        description,
        invocation: candidate.invocation,
        provider: candidate.provider,
        source: candidate.source,
        resourceBase: candidate.resourceBase,
        content,
      };
    },
  };

  ctx.skills.registerProvider(() => provider);
}
