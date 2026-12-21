export const INQUEST_OVERLAY_ATTR = 'data-inquest-overlay';

export const INQUEST_THEME_PREVIEW_ATTR = 'data-inquest-theme-preview';

export const VERDICT_SCHEMA_VERSION = 1 as const;

export type Locale = 'en' | 'zh-CN';

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'zh-CN';
}
