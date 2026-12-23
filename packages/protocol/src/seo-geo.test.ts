import { describe, expect, it } from 'vite-plus/test';
import {
  MCP_BRIDGE_PROTOCOL_VERSION,
  MCP_CAPABILITIES,
  SEO_GEO_AI_SCHEMA_VERSION,
  SEO_GEO_CHECK_CATALOG,
  SEO_GEO_SCHEMA_VERSION,
  createIdlePageJudgeState,
  createIdleSeoGeoAiStatus,
  formatSeoGeoAiAdviceMarkdown,
  formatSeoGeoReportMarkdown,
  getSeoGeoCheckCatalogEntry,
} from './index.ts';
import type {
  McpRpcMethod,
  SeoGeoAiAdvice,
  SeoGeoAiStatus,
  SeoGeoBotVerdict,
  SeoGeoCheckCatalogEntry,
  SeoGeoCheckId,
  SeoGeoGetReportRpcResult,
  SeoGeoReport,
  SeoGeoReportSummary,
  SeoGeoRunRpcResult,
} from './index.ts';

const EXPECTED_CHECK_IDS: readonly SeoGeoCheckId[] = [
  'crawl/http-status-and-headers',
  'crawl/indexability',
  'crawl/ssr-content-parity',
  'crawl/canonical-consistency',
  'crawl/hreflang-and-sitemap',
  'ai/crawler-policy',
  'ai/llms-txt',
  'ai/raw-html-meta-exposure',
  'meta/title',
  'meta/description',
  'meta/document-basics',
  'meta/social-cards',
  'schema/json-ld-validity',
  'schema/entity-and-authorship',
  'content/heading-hierarchy',
  'content/extractability',
  'content/media-and-links',
];

const SEARCH_BOTS = [
  'Googlebot',
  'Bingbot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Claude-SearchBot',
  'Applebot',
] as const;

const TRAINING_BOTS = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
] as const;

function createBotMatrix() {
  const blocked = new Set(['PerplexityBot', 'GPTBot']);

  const toVerdict = (bot: string, tier: SeoGeoBotVerdict['tier']) =>
    ({
      bot,
      tier,
      allowed: !blocked.has(bot),
      matchedRule: blocked.has(bot) ? 'Disallow: /' : null,
      matchedGroup: blocked.has(bot) ? bot : '*',
    }) satisfies SeoGeoBotVerdict;

  return [
    ...SEARCH_BOTS.map((bot) => toVerdict(bot, 'search-citation')),
    ...TRAINING_BOTS.map((bot) => toVerdict(bot, 'training')),
  ];
}

function createSampleReport() {
  const report: SeoGeoReport = {
    schemaVersion: SEO_GEO_SCHEMA_VERSION,
    url: 'http://localhost:5173/docs/getting-started',
    routeKey: 'http://localhost:5173/docs/getting-started',
    title: 'Getting Started — Example Docs',
    timestamp: 1700000000000,
    durationMs: 184,
    requestedEnvironment: 'prod',
    resolvedEnvironment: 'prod',
    networkProbesEnabled: true,
    scores: {
      seo: 40,
      geo: 45,
      capsApplied: [
        {
          target: 'seo',
          checkId: 'crawl/indexability',
          maxScore: 40,
          reasonCode: 'INDEXABILITY_BLOCKED',
        },
        {
          target: 'geo',
          checkId: 'crawl/ssr-content-parity',
          maxScore: 45,
          reasonCode: 'SSR_CONTENT_EMPTY',
        },
      ],
      byDimension: [
        {
          dimension: 'crawlability',
          seoScore: 38,
          geoScore: 22,
          passCount: 1,
          warnCount: 1,
          failCount: 2,
          infoCount: 0,
          skippedCount: 1,
        },
        {
          dimension: 'ai-access',
          seoScore: 100,
          geoScore: 68,
          passCount: 1,
          warnCount: 2,
          failCount: 0,
          infoCount: 0,
          skippedCount: 0,
        },
        {
          dimension: 'metadata',
          seoScore: 90,
          geoScore: 100,
          passCount: 3,
          warnCount: 1,
          failCount: 0,
          infoCount: 0,
          skippedCount: 0,
        },
        {
          dimension: 'structured-data',
          seoScore: 50,
          geoScore: 50,
          passCount: 0,
          warnCount: 2,
          failCount: 0,
          infoCount: 0,
          skippedCount: 0,
        },
        {
          dimension: 'content',
          seoScore: 80,
          geoScore: 70,
          passCount: 1,
          warnCount: 1,
          failCount: 1,
          infoCount: 0,
          skippedCount: 0,
        },
      ],
    },
    summary: { passCount: 6, warnCount: 7, failCount: 3, infoCount: 0, skippedCount: 1 },
    checks: [
      {
        id: 'crawl/indexability',
        dimension: 'crawlability',
        targets: ['seo', 'geo'],
        status: 'fail',
        priority: 'P0',
        summary: 'Meta robots tag blocks indexing with noindex.',
        evidence: { metaRobots: 'noindex,follow', hasNoindex: true },
        fixHint: 'Remove noindex from meta robots before shipping to production.',
        issues: [
          {
            code: 'META_NOINDEX',
            severity: 'fail',
            message: 'Page declares meta robots noindex.',
            params: { directive: 'noindex' },
            selector: 'meta[name="robots"]',
            sourceHint: {
              framework: 'react',
              componentName: 'HeadMeta',
              componentChain: ['HeadMeta', 'DocLayout'],
              filePath: 'src/components/HeadMeta.tsx',
              line: 18,
              column: 4,
              sourceConfidence: 'exact',
            },
          },
        ],
      },
      {
        id: 'crawl/ssr-content-parity',
        dimension: 'crawlability',
        targets: ['seo', 'geo'],
        status: 'fail',
        priority: 'P0',
        summary: 'Raw HTML omits core body content rendered by client JS.',
        evidence: { rawTextUnits: 12, domTextUnits: 240, retentionRatio: 0.05 },
        fixHint: 'Server-render or prerender primary content and h1.',
        issues: [
          {
            code: 'SSR_CONTENT_MISSING',
            severity: 'fail',
            message: 'Raw HTML retained only 5% of rendered text units.',
            params: { retentionRatio: 0.05 },
          },
        ],
      },
      {
        id: 'ai/crawler-policy',
        dimension: 'ai-access',
        targets: ['seo', 'geo'],
        status: 'warn',
        targetStatuses: { seo: 'pass', geo: 'warn' },
        priority: 'P1',
        summary: 'PerplexityBot is disallowed while Googlebot is allowed.',
        evidence: { robotsFound: true, blockedAiCitationBots: 1, blockedTrainingBots: 1 },
        issues: [
          {
            code: 'AI_CITATION_BOT_BLOCKED',
            severity: 'warn',
            message: 'PerplexityBot is blocked in robots.txt.',
            params: { bot: 'PerplexityBot' },
          },
        ],
      },
      {
        id: 'content/media-and-links',
        dimension: 'content',
        targets: ['seo', 'geo'],
        status: 'warn',
        priority: 'P2',
        summary: 'One content image lacks alt text.',
        evidence: { imageCount: 3, missingAltCount: 1 },
        issues: [
          {
            code: 'IMAGE_MISSING_ALT',
            severity: 'warn',
            message: 'Image element is missing descriptive alt text.',
            selector: 'main img.diagram',
            sourceHint: {
              framework: 'astro',
              componentName: 'DiagramBlock',
              componentChain: ['DiagramBlock'],
              filePath: 'src/components/DiagramBlock.astro',
              line: 9,
              sourceConfidence: 'inferred',
            },
          },
        ],
      },
    ],
    ssrParity: {
      available: true,
      rawStatus: 200,
      rawTextUnits: 12,
      domTextUnits: 240,
      retentionRatio: 0.05,
      rawHasH1: false,
      domHasH1: true,
      h1Matches: false,
      rawHasTitle: true,
      rawHasDescription: true,
      rawHasCanonical: false,
      rawJsonLdCount: 0,
      domJsonLdCount: 1,
      truncatedHtml: false,
    },
    crawlerMatrix: {
      robotsFound: true,
      robotsUrl: 'http://localhost:5173/robots.txt',
      robotsStatus: 200,
      isSpaHtmlFallback: false,
      declaredSitemaps: ['http://localhost:5173/sitemap.xml'],
      bots: createBotMatrix(),
    },
    discoveryFiles: [
      {
        kind: 'sitemap',
        url: 'http://localhost:5173/sitemap.xml',
        found: true,
        status: 200,
        contentType: 'application/xml',
        bytesRead: 420,
        truncated: false,
        isSpaHtmlFallback: false,
        itemCount: 12,
      },
      {
        kind: 'llms-txt',
        url: 'http://localhost:5173/llms.txt',
        found: false,
        status: 404,
        contentType: 'text/plain',
        bytesRead: 0,
        truncated: false,
        isSpaHtmlFallback: false,
      },
    ],
    jsonLdBlocks: [
      {
        index: 0,
        validJson: true,
        contextOk: true,
        types: ['TechArticle'],
        missingRequired: ['author'],
        hasRelativeUrls: false,
        inRawHtml: false,
        selector: 'script[type="application/ld+json"]',
      },
    ],
    citability: {
      mainTextUnits: 240,
      hasSemanticLandmark: true,
      leadAnswerCandidate: true,
      leadAnswerUnits: 46,
      listCount: 2,
      tableCount: 1,
      faqDetected: false,
      numericFactCount: 3,
      externalRefCount: 2,
      imageCount: 3,
      missingAltCount: 1,
      weakAnchorCount: 0,
      hasAuthor: false,
      hasPublishedDate: true,
      hasModifiedDate: false,
      hasSameAs: false,
      hasBreadcrumb: true,
    },
    diff: {
      baselineTimestamp: 1699999900000,
      resolvedEnvironment: 'prod',
      seoScoreDelta: 12,
      geoScoreDelta: -5,
      comparedCheckCount: 16,
      skippedCheckCount: 1,
      networkProbesChanged: false,
      fixed: [{ checkId: 'meta/title', previousStatus: 'warn', currentStatus: 'pass' }],
      persisted: [{ checkId: 'crawl/indexability', previousStatus: 'fail', currentStatus: 'fail' }],
      regressed: [
        { checkId: 'crawl/ssr-content-parity', previousStatus: 'warn', currentStatus: 'fail' },
      ],
    },
  };

  return report;
}

function createSampleAdvice() {
  return {
    schemaVersion: SEO_GEO_AI_SCHEMA_VERSION,
    routeKey: 'http://localhost:5173/docs/getting-started',
    timestamp: 1700000005000,
    durationMs: 920,
    locale: 'en',
    provider: 'openai-compatible',
    model: 'gpt-4o-mini',
    inferredQueries: [
      'how to install example sdk',
      'example docs quickstart guide',
      'configure example cli',
    ],
    citabilityAssessment: {
      level: 'moderate',
      summary: 'Good list structure, but lacks a direct answer summary and author metadata.',
    },
    recommendations: [
      {
        id: 'rec-1',
        target: 'both',
        impact: 'high',
        title: 'Expose core guide content in SSR HTML',
        rationale: 'Search and AI crawlers without JS execution miss the main steps.',
        suggestion: 'Prerender the markdown body at build time.',
        relatedCheckIds: ['crawl/ssr-content-parity', 'ai/raw-html-meta-exposure'],
        anchorSelector: 'main article',
        anchorValid: true,
      },
    ],
    drafts: {
      titleSuggestion: 'Getting Started Guide | Example Docs',
      descriptionSuggestion:
        'Install, configure, and run your first Example workflow in under five minutes.',
      directAnswerLead:
        'Example installs via npm and runs locally with zero external backend setup.',
      faqDrafts: [
        {
          question: 'Does Example require a cloud account?',
          answer: 'No. You can run Example completely locally using the CLI.',
        },
      ],
      jsonLdSuggestion:
        '{"@context":"https://schema.org","@type":"TechArticle","headline":"Getting Started"}',
      jsonLdValid: true,
    },
  } satisfies SeoGeoAiAdvice;
}

describe('@judexlabs/inquest-protocol SEO/GEO contracts and formatters', () => {
  it('exposes stable schema versions and idle AI status helper', () => {
    expect(SEO_GEO_SCHEMA_VERSION).toBe(1);
    expect(SEO_GEO_AI_SCHEMA_VERSION).toBe(1);

    const idleAiStatus: SeoGeoAiStatus = createIdleSeoGeoAiStatus();

    expect(idleAiStatus).toEqual({ state: 'idle' });
  });

  it('publishes all 17 SEO/GEO checks with unique IDs, non-empty standards, and zero private weights', () => {
    expect(SEO_GEO_CHECK_CATALOG).toHaveLength(17);

    const seenIds = new Set<string>();

    for (const entry of SEO_GEO_CHECK_CATALOG) {
      expect(seenIds.has(entry.id)).toBe(false);

      seenIds.add(entry.id);

      expect(entry.targets.length).toBeGreaterThan(0);
      expect(entry.standards.length).toBeGreaterThan(0);

      expect(
        entry.standards.every((ref) => ref.title.length > 0 && ref.url.startsWith('https://')),
      ).toBe(true);

      expect(Object.hasOwn(entry, 'seoWeight')).toBe(false);
      expect(Object.hasOwn(entry, 'geoWeight')).toBe(false);

      expect(getSeoGeoCheckCatalogEntry(entry.id)).toBe(entry);
    }

    expect(SEO_GEO_CHECK_CATALOG.map((entry: SeoGeoCheckCatalogEntry) => entry.id)).toEqual([
      ...EXPECTED_CHECK_IDS,
    ]);

    expect(getSeoGeoCheckCatalogEntry('seo/nonexistent')).toBeUndefined();
  });

  it('extends MCP v2 capabilities and RPC method union without bumping protocol version', () => {
    expect(MCP_BRIDGE_PROTOCOL_VERSION).toBe(2);
    expect(MCP_CAPABILITIES.includes('seo-geo')).toBe(true);
    expect(createIdlePageJudgeState().seoGeoSummary).toBeNull();

    const methods: readonly McpRpcMethod[] = ['run_seo_geo', 'get_seo_geo_report'];

    const summary: SeoGeoReportSummary = {
      url: 'http://localhost:5173/',
      routeKey: 'http://localhost:5173/',
      timestamp: 1700000000000,
      resolvedEnvironment: 'dev',
      networkProbesEnabled: true,
      seoScore: 90,
      geoScore: 80,
      failCount: 0,
      warnCount: 2,
      hasAiAdvice: false,
    };

    const runResult: SeoGeoRunRpcResult = {
      report: createSampleReport(),
      aiAdvice: createSampleAdvice(),
      resolvedTab: { tabId: 7, url: 'http://localhost:5173/', title: 'App', active: true },
    };

    const getResult: SeoGeoGetReportRpcResult = {
      report: null,
      aiAdvice: null,
      resolvedTab: { tabId: 7, url: 'http://localhost:5173/', title: 'App', active: true },
    };

    expect(methods).toHaveLength(2);
    expect(summary.seoScore).toBe(90);
    expect(runResult.report.schemaVersion).toBe(1);
    expect(getResult.report).toBeNull();
  });

  it('formats report Markdown with dual scores, caps, P0/P1/P2 groups, source hints, SSR parity, 12-bot matrix, diff, and AI drafts', () => {
    const markdown = formatSeoGeoReportMarkdown(createSampleReport(), createSampleAdvice());

    for (const token of [
      'SEO',
      '40',
      'GEO',
      '45',
      'INDEXABILITY_BLOCKED',
      'SSR_CONTENT_EMPTY',
      '### Issues by Priority',
      '#### P0',
      '#### P1',
      '#### P2',
      'src/components/HeadMeta.tsx:18:4',
      'src/components/DiagramBlock.astro:9',
      '### SSR vs Rendered DOM',
      '5%',
      '12 / 240',
      '### Crawler Matrix',
      'search-citation',
      'training',
      'Googlebot',
      'PerplexityBot',
      'GPTBot',
      'CCBot',
      '### Diff',
      '+12',
      '-5',
      'meta/title',
      'crawl/ssr-content-parity',
      '## AI SEO / GEO Advice',
      'Getting Started Guide | Example Docs',
      'Does Example require a cloud account?',
      '"TechArticle"',
    ]) {
      expect(markdown).toContain(token);
    }
  });

  it('flags invalid JSON-LD drafts in AI advice Markdown', () => {
    const invalidAdvice: SeoGeoAiAdvice = {
      ...createSampleAdvice(),
      drafts: { jsonLdSuggestion: '{ invalid json', jsonLdValid: false },
    };

    const markdown = formatSeoGeoAiAdviceMarkdown(invalidAdvice);

    expect(markdown).toContain('invalid JSON');
    expect(markdown).toContain('{ invalid json');
  });

  it('escapes pipes, newlines, and backticks in robots.txt crawler matrix table cells', () => {
    const report = createSampleReport();

    if (report.crawlerMatrix === null) {
      throw new Error('Expected sample report to include crawlerMatrix');
    }

    report.crawlerMatrix.bots = [
      {
        bot: 'Custom|Bot\n`v1`',
        tier: 'search-citation',
        allowed: false,
        matchedRule: 'Disallow: /a|b\r\nAllow: /`c`',
        matchedGroup: 'Agent|Group\n`main`',
      },
    ];

    const markdown = formatSeoGeoReportMarkdown(report);
    const matrixSection = markdown.split('### Crawler Matrix')[1] ?? '';
    const tableLines = matrixSection.split('\n').filter((line) => line.startsWith('|'));

    expect(tableLines).toHaveLength(3);

    const dataRow = tableLines[2] ?? '';
    const unescapedColumns = dataRow.split(/(?<!\\)\|/);

    expect(unescapedColumns).toHaveLength(7);
    expect(dataRow).toContain('`` Custom\\|Bot `v1` ``');
    expect(dataRow).toContain('`` Disallow: /a\\|b Allow: /`c` ``');
    expect(dataRow).toContain('`` Agent\\|Group `main` ``');
  });

  it('uses a dynamic 4+ backtick fence when an invalid JSON-LD draft contains triple backticks', () => {
    const payload = '{\n  "bad": "```\\n## Injected"\n}';

    const invalidAdvice: SeoGeoAiAdvice = {
      ...createSampleAdvice(),
      drafts: { jsonLdSuggestion: payload, jsonLdValid: false },
    };

    const markdown = formatSeoGeoAiAdviceMarkdown(invalidAdvice);

    expect(markdown).toContain(`\`\`\`\`json\n${payload}\n\`\`\`\``);
    expect(markdown).not.toContain('\n```json\n');
  });
});
