import { describe, expect, it } from 'vite-plus/test';
import { bumpSemver, compareSemver, parseSemver, resolveNpmDistTag } from './semver.ts';

describe('parseSemver', () => {
  it('parses stable and prerelease semver strings', () => {
    expect(parseSemver('0.1.0')).toEqual({
      raw: '0.1.0',
      major: 0,
      minor: 1,
      patch: 0,
      prerelease: [],
    });

    expect(parseSemver('1.2.3-rc.10')).toEqual({
      raw: '1.2.3-rc.10',
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: ['rc', 10],
    });

    expect(parseSemver('1.2.3-0.alpha.2')).toEqual({
      raw: '1.2.3-0.alpha.2',
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: [0, 'alpha', 2],
    });

    expect(parseSemver('1.2.3-rc.1+build.42')).toEqual({
      raw: '1.2.3-rc.1+build.42',
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: ['rc', 1],
    });
  });

  it('rejects non-strict semver strings', () => {
    const invalidInputs = [
      'v1.0.0',
      '1.2',
      '01.0.0',
      '1.02.0',
      '1.0.03',
      '1.0.0-',
      '1.0.0-rc.01',
      '1.0.0-rc..1',
      '',
      ' 1.0.0 ',
    ];

    for (const input of invalidInputs) {
      expect(() => parseSemver(input)).toThrow();
    }
  });
});

describe('compareSemver', () => {
  it('orders major, minor, patch, and prerelease segments numerically and lexically', () => {
    expect(compareSemver('0.10.0', '0.2.0')).toBeGreaterThan(0);

    expect(compareSemver('0.2.0', '0.10.0')).toBeLessThan(0);

    expect(compareSemver('0.2.0', '0.2.0')).toBe(0);

    expect(compareSemver('0.2.0-rc.10', '0.2.0-rc.2')).toBeGreaterThan(0);

    expect(compareSemver('0.2.0', '0.2.0-rc.10')).toBeGreaterThan(0);

    expect(compareSemver('0.2.0-rc.10', '0.2.0')).toBeLessThan(0);

    expect(compareSemver('1.0.0-1', '1.0.0-alpha')).toBeLessThan(0);

    expect(compareSemver('1.0.0-alpha', '1.0.0-alpha.1')).toBeLessThan(0);

    expect(compareSemver('1.0.0-alpha', '1.0.0-beta')).toBeLessThan(0);

    expect(compareSemver('1.0.0+build.1', '1.0.0+build.2')).toBe(0);
  });
});

describe('bumpSemver', () => {
  it('bumps stable versions for release and prerelease kinds', () => {
    expect(bumpSemver('0.1.0', 'patch')).toBe('0.1.1');

    expect(bumpSemver('0.1.0', 'minor')).toBe('0.2.0');

    expect(bumpSemver('0.1.5', 'major')).toBe('1.0.0');

    expect(bumpSemver('0.1.0', 'prepatch')).toBe('0.1.1-rc.0');

    expect(bumpSemver('0.1.0', 'preminor')).toBe('0.2.0-rc.0');

    expect(bumpSemver('0.1.0', 'premajor')).toBe('1.0.0-rc.0');

    expect(bumpSemver('0.1.0', 'preminor', 'beta')).toBe('0.2.0-beta.0');
  });

  it('increments matching prereleases, switches preids, and graduates prereleases', () => {
    expect(bumpSemver('0.2.0-rc.0', 'preminor', 'rc')).toBe('0.2.0-rc.1');

    expect(bumpSemver('0.2.0-0.0', 'preminor', '0')).toBe('0.2.0-0.1');

    expect(bumpSemver('0.2.0-0.0', 'preminor', '1')).toBe('0.2.0-1.0');

    expect(bumpSemver('0.2.0-rc.0', 'prepatch', 'rc')).toBe('0.2.0-rc.1');

    expect(bumpSemver('1.0.0-rc.0', 'premajor', 'rc')).toBe('1.0.0-rc.1');

    expect(bumpSemver('0.2.0-alpha.1', 'preminor', 'rc')).toBe('0.2.0-rc.0');

    expect(bumpSemver('0.2.0-alpha.1', 'prepatch', 'rc')).toBe('0.2.0-rc.0');

    expect(bumpSemver('0.2.1-rc.0', 'preminor', 'rc')).toBe('0.3.0-rc.0');

    expect(bumpSemver('0.2.0-rc.0', 'premajor', 'rc')).toBe('1.0.0-rc.0');

    expect(bumpSemver('0.2.0-rc.1', 'patch')).toBe('0.2.0');

    expect(bumpSemver('0.2.0-rc.1', 'minor')).toBe('0.2.0');

    expect(bumpSemver('0.2.1-rc.1', 'minor')).toBe('0.3.0');

    expect(bumpSemver('1.0.0-rc.1', 'major')).toBe('1.0.0');

    expect(bumpSemver('0.2.0-rc.1', 'major')).toBe('1.0.0');
  });

  it('rejects invalid preids', () => {
    expect(() => bumpSemver('0.1.0', 'preminor', '')).toThrow();

    expect(() => bumpSemver('0.1.0', 'preminor', 'rc.1')).toThrow();
  });
});

describe('resolveNpmDistTag', () => {
  it('maps stable and prerelease versions to expected npm dist-tags', () => {
    expect(resolveNpmDistTag('0.1.0')).toBe('latest');

    expect(resolveNpmDistTag('0.2.0-rc.1')).toBe('rc');

    expect(resolveNpmDistTag('0.2.0-beta.0')).toBe('beta');

    expect(resolveNpmDistTag('0.2.0-0')).toBe('next');
  });
});
