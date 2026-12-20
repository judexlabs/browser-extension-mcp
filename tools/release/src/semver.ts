export type BumpKind = 'patch' | 'minor' | 'major' | 'prepatch' | 'preminor' | 'premajor';

export interface ParsedSemver {
  raw: string;
  major: number;
  minor: number;
  patch: number;
  prerelease: readonly (string | number)[];
}

const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

const DIGITS_ONLY_PATTERN = /^\d+$/;

const PRERELEASE_ID_PATTERN = /^[0-9A-Za-z-]+$/;

function parsePrereleaseIdentifiers(rawPrerelease: string | undefined) {
  if (rawPrerelease === undefined) {
    return [];
  }

  const parts = rawPrerelease.split('.');
  const identifiers: (string | number)[] = [];

  for (const part of parts) {
    if (DIGITS_ONLY_PATTERN.test(part)) {
      if (part.length > 1 && part.startsWith('0')) {
        return null;
      }

      const numericValue = Number(part);

      if (!Number.isSafeInteger(numericValue)) {
        return null;
      }

      identifiers.push(numericValue);
    } else {
      identifiers.push(part);
    }
  }

  return identifiers;
}

function tryParseSemver(input: string) {
  const match = SEMVER_PATTERN.exec(input);

  if (match === null) {
    return null;
  }

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);

  if (
    !Number.isSafeInteger(major) ||
    !Number.isSafeInteger(minor) ||
    !Number.isSafeInteger(patch)
  ) {
    return null;
  }

  const prerelease = parsePrereleaseIdentifiers(match[4]);

  if (prerelease === null) {
    return null;
  }

  return {
    raw: input,
    major,
    minor,
    patch,
    prerelease,
  } satisfies ParsedSemver;
}

function compareIdentifiers(left: string | number, right: string | number) {
  if (left === right) {
    return 0;
  }

  const leftIsNumber = typeof left === 'number';
  const rightIsNumber = typeof right === 'number';

  if (leftIsNumber && rightIsNumber) {
    return left < right ? -1 : 1;
  }

  if (leftIsNumber) {
    return -1;
  }

  if (rightIsNumber) {
    return 1;
  }

  return left < right ? -1 : 1;
}

function comparePrerelease(
  left: readonly (string | number)[],
  right: readonly (string | number)[],
) {
  if (left.length === 0 && right.length === 0) {
    return 0;
  }

  if (left.length === 0) {
    return 1;
  }

  if (right.length === 0) {
    return -1;
  }

  const sharedLength = Math.min(left.length, right.length);

  for (let index = 0; index < sharedLength; index += 1) {
    const leftPart = left[index];
    const rightPart = right[index];

    if (leftPart === undefined || rightPart === undefined) {
      continue;
    }

    const diff = compareIdentifiers(leftPart, rightPart);

    if (diff !== 0) {
      return diff;
    }
  }

  if (left.length === right.length) {
    return 0;
  }

  return left.length < right.length ? -1 : 1;
}

function validatePreid(preid: string) {
  if (!PRERELEASE_ID_PATTERN.test(preid)) {
    throw new Error(`Invalid prerelease identifier: "${preid}".`);
  }

  if (DIGITS_ONLY_PATTERN.test(preid) && preid.length > 1 && preid.startsWith('0')) {
    throw new Error(`Invalid numeric prerelease identifier with leading zero: "${preid}".`);
  }
}

function formatNextPrerelease(prerelease: readonly (string | number)[], preid: string) {
  if (String(prerelease[0]) !== preid) {
    return `${preid}.0`;
  }

  const next = [...prerelease];
  const lastIndex = next.length - 1;
  const last = next[lastIndex];

  if (typeof last === 'number') {
    next[lastIndex] = last + 1;

    return next.join('.');
  }

  next.push(0);

  return next.join('.');
}

export function parseSemver(input: string) {
  const parsed = tryParseSemver(input);

  if (parsed === null) {
    throw new Error(`Invalid strict semver string: "${input}".`);
  }

  return parsed;
}

export function compareSemver(left: string, right: string) {
  const parsedLeft = parseSemver(left);
  const parsedRight = parseSemver(right);

  if (parsedLeft.major !== parsedRight.major) {
    return parsedLeft.major < parsedRight.major ? -1 : 1;
  }

  if (parsedLeft.minor !== parsedRight.minor) {
    return parsedLeft.minor < parsedRight.minor ? -1 : 1;
  }

  if (parsedLeft.patch !== parsedRight.patch) {
    return parsedLeft.patch < parsedRight.patch ? -1 : 1;
  }

  return comparePrerelease(parsedLeft.prerelease, parsedRight.prerelease);
}

export function bumpSemver(current: string, bump: BumpKind, preid = 'rc') {
  const parsed = parseSemver(current);
  const hasPrerelease = parsed.prerelease.length > 0;

  validatePreid(preid);

  switch (bump) {
    case 'patch':
      return hasPrerelease
        ? `${parsed.major}.${parsed.minor}.${parsed.patch}`
        : `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
    case 'minor':
      return hasPrerelease && parsed.patch === 0
        ? `${parsed.major}.${parsed.minor}.0`
        : `${parsed.major}.${parsed.minor + 1}.0`;
    case 'major':
      return hasPrerelease && parsed.minor === 0 && parsed.patch === 0
        ? `${parsed.major}.0.0`
        : `${parsed.major + 1}.0.0`;
    case 'prepatch':
      return hasPrerelease
        ? `${parsed.major}.${parsed.minor}.${parsed.patch}-${formatNextPrerelease(parsed.prerelease, preid)}`
        : `${parsed.major}.${parsed.minor}.${parsed.patch + 1}-${preid}.0`;
    case 'preminor':
      return hasPrerelease && parsed.patch === 0
        ? `${parsed.major}.${parsed.minor}.0-${formatNextPrerelease(parsed.prerelease, preid)}`
        : `${parsed.major}.${parsed.minor + 1}.0-${preid}.0`;
    case 'premajor':
      return hasPrerelease && parsed.minor === 0 && parsed.patch === 0
        ? `${parsed.major}.0.0-${formatNextPrerelease(parsed.prerelease, preid)}`
        : `${parsed.major + 1}.0.0-${preid}.0`;
  }
}

export function resolveNpmDistTag(version: string) {
  const parsed = parseSemver(version);

  if (parsed.prerelease.length === 0) {
    return 'latest';
  }

  const firstIdentifier = parsed.prerelease[0];

  if (typeof firstIdentifier === 'string' && firstIdentifier.length > 0) {
    return firstIdentifier;
  }

  return 'next';
}
