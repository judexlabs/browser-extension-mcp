import type { SeoGeoCheckId } from './check-types.ts';
import type { SeoGeoCheckTarget, SeoGeoDimension } from './ids.ts';

export type SeoGeoStandardSource =
  | 'W3C'
  | 'WCAG'
  | 'MDN'
  | 'IETF'
  | 'Google Search Central'
  | 'Schema.org'
  | 'Open Graph'
  | 'llms.txt';

export interface SeoGeoStandardRef {
  source: SeoGeoStandardSource;
  code?: string;
  title: string;
  url: string;
}

export interface SeoGeoCheckCatalogEntry {
  id: SeoGeoCheckId;
  dimension: SeoGeoDimension;
  targets: readonly SeoGeoCheckTarget[];
  requiresNetwork: boolean;
  standards: readonly SeoGeoStandardRef[];
}

export const SEO_GEO_CHECK_CATALOG: readonly SeoGeoCheckCatalogEntry[] = [
  {
    id: 'crawl/http-status-and-headers',
    dimension: 'crawlability',
    targets: ['seo', 'geo'],
    requiresNetwork: true,
    standards: [
      {
        source: 'IETF',
        code: 'RFC 9110',
        title: 'HTTP Semantics',
        url: 'https://www.rfc-editor.org/rfc/rfc9110.html',
      },
      {
        source: 'Google Search Central',
        title: 'HTTP status codes and network errors',
        url: 'https://developers.google.com/search/docs/crawling-indexing/http-network-errors',
      },
    ],
  },
  {
    id: 'crawl/indexability',
    dimension: 'crawlability',
    targets: ['seo', 'geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Robots meta tag and X-Robots-Tag specifications',
        url: 'https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag',
      },
    ],
  },
  {
    id: 'crawl/ssr-content-parity',
    dimension: 'crawlability',
    targets: ['seo', 'geo'],
    requiresNetwork: true,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Understand the JavaScript SEO basics',
        url: 'https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics',
      },
    ],
  },
  {
    id: 'crawl/canonical-consistency',
    dimension: 'crawlability',
    targets: ['seo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Consolidate duplicate URLs',
        url: 'https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls',
      },
      {
        source: 'MDN',
        title: '<link>: The External Resource Link element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/link',
      },
    ],
  },
  {
    id: 'crawl/hreflang-and-sitemap',
    dimension: 'crawlability',
    targets: ['seo'],
    requiresNetwork: true,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Localized versions of your pages',
        url: 'https://developers.google.com/search/docs/specialty/international/localized-versions',
      },
      {
        source: 'Google Search Central',
        title: 'Learn about sitemaps',
        url: 'https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview',
      },
    ],
  },
  {
    id: 'ai/crawler-policy',
    dimension: 'ai-access',
    targets: ['seo', 'geo'],
    requiresNetwork: true,
    standards: [
      {
        source: 'IETF',
        code: 'RFC 9309',
        title: 'Robots Exclusion Protocol',
        url: 'https://www.rfc-editor.org/rfc/rfc9309.html',
      },
      {
        source: 'Google Search Central',
        title: 'Introduction to robots.txt',
        url: 'https://developers.google.com/search/docs/crawling-indexing/robots/intro',
      },
    ],
  },
  {
    id: 'ai/llms-txt',
    dimension: 'ai-access',
    targets: ['geo'],
    requiresNetwork: true,
    standards: [
      {
        source: 'llms.txt',
        title: 'The /llms.txt file proposal',
        url: 'https://llmstxt.org/',
      },
    ],
  },
  {
    id: 'ai/raw-html-meta-exposure',
    dimension: 'ai-access',
    targets: ['seo', 'geo'],
    requiresNetwork: true,
    standards: [
      {
        source: 'Google Search Central',
        title: 'JavaScript SEO basics',
        url: 'https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics',
      },
      {
        source: 'W3C',
        title: 'HTML Standard — Document metadata',
        url: 'https://html.spec.whatwg.org/multipage/semantics.html',
      },
    ],
  },
  {
    id: 'meta/title',
    dimension: 'metadata',
    targets: ['seo', 'geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Influencing your title links in search results',
        url: 'https://developers.google.com/search/docs/appearance/title-link',
      },
      {
        source: 'WCAG',
        code: '2.1 SC 2.4.2',
        title: 'Page Titled',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/page-titled.html',
      },
      {
        source: 'MDN',
        title: '<title>: The Document Title element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/title',
      },
    ],
  },
  {
    id: 'meta/description',
    dimension: 'metadata',
    targets: ['seo', 'geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Control your snippets in search results',
        url: 'https://developers.google.com/search/docs/appearance/snippet',
      },
      {
        source: 'MDN',
        title: 'Standard metadata names',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/meta/name',
      },
    ],
  },
  {
    id: 'meta/document-basics',
    dimension: 'metadata',
    targets: ['seo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 3.1.1',
        title: 'Language of Page',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/language-of-page.html',
      },
      {
        source: 'IETF',
        code: 'RFC 5646',
        title: 'Tags for Identifying Languages (BCP 47)',
        url: 'https://www.rfc-editor.org/rfc/rfc5646.html',
      },
      {
        source: 'MDN',
        title: 'Viewport meta tag',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Viewport_meta_tag',
      },
    ],
  },
  {
    id: 'meta/social-cards',
    dimension: 'metadata',
    targets: ['seo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Open Graph',
        title: 'The Open Graph protocol',
        url: 'https://ogp.me/',
      },
    ],
  },
  {
    id: 'schema/json-ld-validity',
    dimension: 'structured-data',
    targets: ['seo', 'geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Schema.org',
        title: 'Getting started with schema.org using Microdata and JSON-LD',
        url: 'https://schema.org/docs/gs.html',
      },
      {
        source: 'Google Search Central',
        title: 'Introduction to structured data markup',
        url: 'https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data',
      },
    ],
  },
  {
    id: 'schema/entity-and-authorship',
    dimension: 'structured-data',
    targets: ['geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Creating helpful, reliable, people-first content',
        url: 'https://developers.google.com/search/docs/fundamentals/creating-helpful-content',
      },
      {
        source: 'Schema.org',
        title: 'Article',
        url: 'https://schema.org/Article',
      },
    ],
  },
  {
    id: 'content/heading-hierarchy',
    dimension: 'content',
    targets: ['seo', 'geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 1.3.1',
        title: 'Info and Relationships',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/info-and-relationships.html',
      },
      {
        source: 'WCAG',
        code: '2.1 SC 2.4.6',
        title: 'Headings and Labels',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/headings-and-labels.html',
      },
      {
        source: 'MDN',
        title: 'Heading elements (<h1>–<h6>)',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements',
      },
    ],
  },
  {
    id: 'content/extractability',
    dimension: 'content',
    targets: ['geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'Google Search Central',
        title: 'Creating helpful, reliable, people-first content',
        url: 'https://developers.google.com/search/docs/fundamentals/creating-helpful-content',
      },
      {
        source: 'MDN',
        title: '<main>: The Main element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/main',
      },
    ],
  },
  {
    id: 'content/media-and-links',
    dimension: 'content',
    targets: ['seo', 'geo'],
    requiresNetwork: false,
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 1.1.1',
        title: 'Non-text Content',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/non-text-content.html',
      },
      {
        source: 'WCAG',
        code: '2.1 SC 2.4.4',
        title: 'Link Purpose (In Context)',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/link-purpose-in-context.html',
      },
      {
        source: 'MDN',
        title: '<img>: The Image Embed element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/img',
      },
    ],
  },
];

const SEO_GEO_CATALOG_BY_ID = new Map<string, SeoGeoCheckCatalogEntry>(
  SEO_GEO_CHECK_CATALOG.map((entry) => [entry.id, entry]),
);

export function getSeoGeoCheckCatalogEntry(id: string) {
  return SEO_GEO_CATALOG_BY_ID.get(id);
}
