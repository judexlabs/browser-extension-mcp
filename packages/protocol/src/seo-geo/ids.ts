export const SEO_GEO_SCHEMA_VERSION = 1 as const;

export type SeoGeoEnvironmentMode = 'auto' | 'dev' | 'prod';

export type SeoGeoResolvedEnvironment = 'dev' | 'prod';

export type SeoGeoDimension =
  | 'crawlability'
  | 'ai-access'
  | 'metadata'
  | 'structured-data'
  | 'content';

export type SeoGeoCheckTarget = 'seo' | 'geo';

export type SeoGeoCheckStatus = 'pass' | 'warn' | 'fail' | 'info' | 'skipped';
