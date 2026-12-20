import { compareSemver, parseSemver } from './semver.ts';

const PACKAGE_NAME_PATTERN = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;

export function parsePackageTag(tag: string) {
  const separatorIndex = tag.lastIndexOf('@');

  if (separatorIndex <= 0) {
    return null;
  }

  const packageName = tag.slice(0, separatorIndex);

  if (!PACKAGE_NAME_PATTERN.test(packageName)) {
    return null;
  }

  const version = tag.slice(separatorIndex + 1);

  try {
    parseSemver(version);
  } catch {
    return null;
  }

  return {
    packageName,
    version,
  };
}

export function findLatestPackageTag(tags: readonly string[], packageName: string) {
  let latest: { tag: string; version: string } | null = null;

  for (const tag of tags) {
    const parsed = parsePackageTag(tag);

    if (parsed !== null && parsed.packageName === packageName) {
      if (latest === null || compareSemver(parsed.version, latest.version) > 0) {
        latest = { tag, version: parsed.version };
      }
    }
  }

  return latest === null ? null : latest.tag;
}
