import { createFileRoute } from '@tanstack/react-router';
import { InquestPage } from '@/components/pages/inquest-page';
import { getInquestDictionary } from '@/i18n/dictionaries/inquest';
import { buildPageHead } from '@/lib/head';
import { buildInquestSoftwareApplicationJsonLd } from '@/lib/product-jsonld';

const dict = getInquestDictionary('zh-cn');

export const Route = createFileRoute('/zh-cn/')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/',
      locale: 'zh-cn',
      jsonLd: [buildInquestSoftwareApplicationJsonLd('zh-cn')],
    }),
  component: ChineseIndexRoute,
});

function ChineseIndexRoute() {
  return <InquestPage locale="zh-cn" />;
}
