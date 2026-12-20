import { describe, expect, it } from 'vite-plus/test';
import { findLatestPackageTag, parsePackageTag } from './tags.ts';

describe('parsePackageTag', () => {
  it('parses valid scoped and unscoped package tags', () => {
    expect(parsePackageTag('@judexlabs/browser-extension-mcp@0.2.0-rc.1')).toEqual({
      packageName: '@judexlabs/browser-extension-mcp',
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
      '@judexlabs/browser-extension-mcp',
      '@judexlabs/browser-extension-mcp@v0.2.0',
      '@judexlabs/browser-extension-mcp@01.0.0',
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
      '@judexlabs/browser-extension-protocol@0.10.0',
      '@judexlabs/browser-extension-protocol@0.2.0',
      '@judexlabs/browser-extension-mcp@0.9.0',
      '@judexlabs/browser-extension-protocol@0.10.0-rc.1',
      'v1.0.0',
    ];

    expect(findLatestPackageTag(tags, '@judexlabs/browser-extension-protocol')).toBe(
      '@judexlabs/browser-extension-protocol@0.10.0',
    );

    expect(
      findLatestPackageTag(
        [
          '@judexlabs/browser-extension-mcp@0.2.0-rc.2',
          '@judexlabs/browser-extension-mcp@0.2.0-rc.10',
        ],
        '@judexlabs/browser-extension-mcp',
      ),
    ).toBe('@judexlabs/browser-extension-mcp@0.2.0-rc.10');

    expect(findLatestPackageTag(tags, '@judexlabs/missing')).toBeNull();
  });
});
