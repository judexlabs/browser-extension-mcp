import { describe, expect, it } from 'vite-plus/test';
import { findLatestPackageTag, parsePackageTag } from './tags.ts';

describe('parsePackageTag', () => {
  it('parses valid scoped and unscoped package tags', () => {
    expect(parsePackageTag('@judexlabs/inquest-mcp@0.2.0-rc.1')).toEqual({
      packageName: '@judexlabs/inquest-mcp',
      version: '0.2.0-rc.1',
    });

    expect(parsePackageTag('simple-pkg@1.0.0')).toEqual({
      packageName: 'simple-pkg',
      version: '1.0.0',
    });
  });

  it('returns null for malformed tags', () => {
    const invalidTags = [
      'v0.2.0',
      '@judexlabs/inquest-mcp',
      '@judexlabs/inquest-mcp@v0.2.0',
      '@judexlabs/inquest-mcp@01.0.0',
      'invalid/pkg@1.0.0',
      '',
    ];

    for (const tag of invalidTags) {
      expect(parsePackageTag(tag)).toBeNull();
    }
  });
});

describe('findLatestPackageTag', () => {
  it('selects the highest semver tag for the target package across mixed tags', () => {
    const tags = [
      '@judexlabs/inquest-protocol@0.10.0',
      '@judexlabs/inquest-protocol@0.2.0',
      '@judexlabs/inquest-mcp@0.9.0',
      '@judexlabs/inquest-protocol@0.10.0-rc.1',
      'v1.0.0',
    ];

    expect(findLatestPackageTag(tags, '@judexlabs/inquest-protocol')).toBe(
      '@judexlabs/inquest-protocol@0.10.0',
    );

    expect(
      findLatestPackageTag(
        ['@judexlabs/inquest-mcp@0.2.0-rc.2', '@judexlabs/inquest-mcp@0.2.0-rc.10'],
        '@judexlabs/inquest-mcp',
      ),
    ).toBe('@judexlabs/inquest-mcp@0.2.0-rc.10');

    expect(findLatestPackageTag(tags, '@judexlabs/missing')).toBeNull();
  });
});
