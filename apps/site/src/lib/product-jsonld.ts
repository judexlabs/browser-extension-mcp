import { SITE_CONFIG } from '@/config/site';
import type { Locale } from '@/i18n/locales';
import { getCanonicalUrl, toSitePath } from '@/i18n/urls';

export function buildInquestSoftwareApplicationJsonLd(locale: Locale): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Inquest',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Google Chrome',
    softwareVersion: SITE_CONFIG.version,
    url: getCanonicalUrl(toSitePath('/', locale)),
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}
