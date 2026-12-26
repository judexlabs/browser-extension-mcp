import { createFileRoute } from '@tanstack/react-router';
import { InquestPage } from '@/components/pages/inquest-page';
import { getInquestDictionary } from '@/i18n/dictionaries/inquest';
import { buildPageHead } from '@/lib/head';
import { buildInquestSoftwareApplicationJsonLd } from '@/lib/product-jsonld';

const dict = getInquestDictionary('en');

export const Route = createFileRoute('/')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/',
      locale: 'en',
      jsonLd: [buildInquestSoftwareApplicationJsonLd('en')],
    }),
  component: EnglishIndexRoute,
});

function EnglishIndexRoute() {
  return <InquestPage locale="en" />;
}
