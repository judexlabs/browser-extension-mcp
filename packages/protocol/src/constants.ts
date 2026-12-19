export const JUDEX_OVERLAY_ATTR = 'data-judex-overlay';

export const JUDEX_THEME_PREVIEW_ATTR = 'data-judex-theme-preview';

export const VERDICT_SCHEMA_VERSION = 1 as const;

export type Locale = 'en' | 'zh-CN';

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'zh-CN';
}
