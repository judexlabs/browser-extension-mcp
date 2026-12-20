import { describe, expect, it } from 'vite-plus/test';
import { classifyCommits } from './commits.ts';

describe('classifyCommits', () => {
  it('classifies feat commits as minor bump', () => {
    const result = classifyCommits(
      [{ sha: 'aaa1111', subject: 'feat(mcp): add tool', body: '' }],
      '0.1.0',
    );

    expect(result).toEqual({
      visibleCount: 1,
      skippedSubjects: [],
      recommendedBump: 'minor',
      hasBreaking: false,
      hasFeature: true,
    });
  });

  it('classifies fix and chore(deps) commits as patch bump', () => {
    const fixResult = classifyCommits(
      [{ sha: 'bbb2222', subject: 'fix(mcp): handle timeout', body: '' }],
      '0.1.0',
    );

    expect(fixResult).toEqual({
      visibleCount: 1,
      skippedSubjects: [],
      recommendedBump: 'patch',
      hasBreaking: false,
      hasFeature: false,
    });

    const depsResult = classifyCommits(
      [{ sha: 'ccc3333', subject: 'chore(deps): bump ws to 8.24.0', body: '' }],
      '0.1.0',
    );

    expect(depsResult).toEqual({
      visibleCount: 1,
      skippedSubjects: [],
      recommendedBump: 'patch',
      hasBreaking: false,
      hasFeature: false,
    });
  });

  it('classifies perf, refactor, and docs commits as visible patch bumps', () => {
    const result = classifyCommits(
      [
        { sha: 'ddd4444', subject: 'perf(mcp): avoid duplicate parse', body: '' },
        { sha: 'eee5555', subject: 'refactor(protocol): simplify union', body: '' },
        { sha: 'fff6666', subject: 'docs: clarify setup guide', body: '' },
      ],
      '1.2.3',
    );

    expect(result).toEqual({
      visibleCount: 3,
      skippedSubjects: [],
      recommendedBump: 'patch',
      hasBreaking: false,
      hasFeature: false,
    });
  });

  it('skips non-release conventional types and unconventional subjects', () => {
    const result = classifyCommits(
      [
        { sha: '111aaaa', subject: 'test(mcp): add test', body: '' },
        { sha: '222bbbb', subject: 'ci: update cache', body: '' },
        {
          sha: '333cccc',
          subject: 'chore(release): @judexlabs/browser-extension-mcp@0.1.0',
          body: '',
        },
        { sha: '444dddd', subject: 'style: format files', body: '' },
        { sha: '555eeee', subject: 'build: update tsconfig', body: '' },
        { sha: '666ffff', subject: 'chore: internal cleanup', body: '' },
        { sha: '7770000', subject: 'Merge pull request #12 from main', body: '' },
      ],
      '0.1.0',
    );

    expect(result).toEqual({
      visibleCount: 0,
      skippedSubjects: [
        'test(mcp): add test',
        'ci: update cache',
        'chore(release): @judexlabs/browser-extension-mcp@0.1.0',
        'style: format files',
        'build: update tsconfig',
        'chore: internal cleanup',
        'Merge pull request #12 from main',
      ],
      recommendedBump: null,
      hasBreaking: false,
      hasFeature: false,
    });
  });

  it('protects breaking commits and bumps minor on 0.x and major on >=1.0.0', () => {
    const footerCommits = [
      {
        sha: '8881111',
        subject: 'chore(protocol): drop legacy field',
        body: 'BREAKING CHANGE: removed legacy field',
      },
    ];

    expect(classifyCommits(footerCommits, '0.1.0')).toEqual({
      visibleCount: 1,
      skippedSubjects: [],
      recommendedBump: 'minor',
      hasBreaking: true,
      hasFeature: false,
    });

    expect(classifyCommits(footerCommits, '1.0.0')).toEqual({
      visibleCount: 1,
      skippedSubjects: [],
      recommendedBump: 'major',
      hasBreaking: true,
      hasFeature: false,
    });

    const bangCommits = [
      {
        sha: '9992222',
        subject: 'chore(protocol)!: drop legacy field',
        body: '',
      },
      {
        sha: '0003333',
        subject: 'fix(mcp): tweak log format',
        body: 'Details\n\nBREAKING-CHANGE: json line format',
      },
    ];

    expect(classifyCommits(bangCommits, '0.2.0-rc.1').recommendedBump).toBe('minor');
    expect(classifyCommits(bangCommits, '2.0.0').recommendedBump).toBe('major');
  });

  it('returns null bump for an empty commit list', () => {
    expect(classifyCommits([], '0.1.0')).toEqual({
      visibleCount: 0,
      skippedSubjects: [],
      recommendedBump: null,
      hasBreaking: false,
      hasFeature: false,
    });
  });
});
