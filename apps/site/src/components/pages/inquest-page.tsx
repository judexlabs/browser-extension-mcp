import { ArrowRightIcon, ArrowUpRightIcon } from 'lucide-react';
import { HarnessInstaller } from '@/components/sections/harness-installer';
import { RulesOverview } from '@/components/sections/rules-overview';
import { ShowcaseInstrument } from '@/components/showcase/ShowcaseInstrument';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { SITE_CONFIG } from '@/config/site';
import { getCommonDictionary } from '@/i18n/dictionaries/common';
import { getInquestDictionary } from '@/i18n/dictionaries/inquest';
import type { Locale } from '@/i18n/locales';
import { toDocsPath } from '@/i18n/urls';
import { cn } from '@/lib/utils';

export interface InquestPageProps {
  readonly locale: Locale;
}

export function InquestPage({ locale }: InquestPageProps) {
  const dict = getInquestDictionary(locale);
  const common = getCommonDictionary(locale);
  const chromeStore = SITE_CONFIG.stores.chrome;
  const docsRulesHref = toDocsPath('rules', locale);
  const docsOverviewHref = toDocsPath('', locale);
  const privacyHref =
    locale === 'zh-cn'
      ? `${SITE_CONFIG.orgHomeUrl}/zh-cn/privacy/inquest`
      : SITE_CONFIG.privacyExtensionUrl;

  return (
    <div data-pagefind-body className="flex flex-col">
      <section aria-labelledby="hero-heading" className="bg-background">
        <div className="mx-auto w-full max-w-6xl px-4 pt-16 pb-12 sm:px-6 sm:pt-24 sm:pb-16">
          <div className="max-w-3xl">
            <h1
              id="hero-heading"
              className="text-[clamp(2.125rem,4.5vw,3.375rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-foreground text-balance"
            >
              {dict.hero.heading}
            </h1>
            <p className="mt-4 max-w-[58ch] text-[1.0625rem] leading-[1.65] text-muted-foreground text-pretty">
              {dict.hero.leadBeforeCode}
              <code className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[0.875em] text-foreground">
                {dict.hero.leadCode}
              </code>
              {dict.hero.leadAfterCode}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#install"
                className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'px-4.5')}
              >
                {dict.hero.installCta}
              </a>
              <a
                href="#mcp"
                className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'px-4.5')}
              >
                {dict.hero.mcpCta}
              </a>
            </div>

            <p className="mt-6 font-mono text-xs leading-relaxed text-muted-foreground tabular-nums">
              {dict.hero.metaLine}
            </p>
          </div>
        </div>
      </section>

      <section
        id="showcase"
        aria-labelledby="showcase-heading"
        className="scroll-mt-20 bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2
              id="showcase-heading"
              className="font-mono text-[0.6875rem] font-semibold tracking-[0.08em] text-muted-foreground uppercase"
            >
              {dict.showcase.heading}
            </h2>
            <span className="font-mono text-xs text-muted-foreground">{dict.showcase.caption}</span>
          </div>

          <ShowcaseInstrument locale={locale} />
        </div>
      </section>

      <section
        id="philosophy"
        aria-labelledby="philosophy-heading"
        className="scroll-mt-20 border-t border-border bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <h2
              id="philosophy-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-foreground text-balance sm:text-3xl"
            >
              {dict.philosophy.heading}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {dict.philosophy.pillars.map((pillar) => (
              <Card key={pillar.index}>
                <CardHeader>
                  <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                    {pillar.index}
                  </span>
                  <CardTitle className="text-base">{pillar.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                    {pillar.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section
        id="rules"
        aria-labelledby="rules-heading"
        className="scroll-mt-20 border-t border-border bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2
                id="rules-heading"
                className="text-2xl font-semibold tracking-[-0.02em] text-foreground text-balance sm:text-3xl"
              >
                {dict.rules.heading}
              </h2>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty">
                {dict.rules.leadBeforeLoopback}
                <code className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
                  {dict.rules.loopbackCode}
                </code>
                {dict.rules.leadBetween}
                <code className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
                  {dict.rules.stdioCode}
                </code>
                {dict.rules.leadAfterStdio}
              </p>
            </div>

            <a
              href={docsRulesHref}
              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-foreground underline-offset-4 transition-colors hover:text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span>{dict.rules.docsLinkLabel}</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="mt-8">
            <RulesOverview locale={locale} />
          </div>

          <div id="mcp" className="mt-14 scroll-mt-20 border-t border-border pt-12">
            <div className="mb-5 max-w-2xl">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-foreground">
                {dict.mcpSection.heading}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-pretty">
                {dict.mcpSection.leadBeforeLink}
                <a
                  href={SITE_CONFIG.mcpInstallUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs text-foreground underline underline-offset-4 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  INSTALL.md
                  <span className="sr-only"> {common.nav.externalHint}</span>
                </a>
                {dict.mcpSection.leadAfterLink}
                <code className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-xs text-foreground">
                  {dict.mcpSection.repoCode}
                </code>
                {dict.mcpSection.leadSuffix}
              </p>
            </div>

            <HarnessInstaller locale={locale} />
          </div>
        </div>
      </section>

      <section
        id="install"
        aria-labelledby="install-heading"
        className="scroll-mt-20 border-t border-border bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <h2
              id="install-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-foreground text-balance sm:text-3xl"
            >
              {dict.install.heading}
            </h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty">
              {dict.install.lead}
            </p>
          </div>

          <Card className="mt-8 gap-6">
            <CardContent className="flex flex-col gap-6 pt-2 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-lg font-semibold tracking-[-0.01em] text-foreground">
                  {dict.install.storeCardTitle}
                </h3>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {dict.install.storeCardSubtitle}
                </p>

                {chromeStore.status === 'live' && chromeStore.url ? (
                  <Badge
                    variant="outline"
                    className="mt-4 border-emerald-500/30 bg-emerald-500/10 font-mono text-emerald-700 tabular-nums dark:text-emerald-400"
                  >
                    {dict.install.liveBadge}
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="mt-4 border-amber-500/30 bg-amber-500/10 font-mono text-amber-700 tabular-nums dark:text-amber-400"
                  >
                    {dict.install.pendingBadge}
                  </Badge>
                )}
              </div>

              {chromeStore.status === 'live' && chromeStore.url ? (
                <a
                  href={chromeStore.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'px-5')}
                >
                  {dict.install.addToChrome}
                  <span className="sr-only"> {common.nav.externalHint}</span>
                </a>
              ) : (
                <a
                  href={SITE_CONFIG.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'px-4')}
                >
                  {dict.install.viewMcpOnGithub}
                  <span className="sr-only"> {common.nav.externalHint}</span>
                </a>
              )}
            </CardContent>

            <CardFooter className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border text-sm">
              <a
                href={docsOverviewHref}
                className="inline-flex min-h-8 items-center gap-1 text-foreground underline-offset-4 transition-colors hover:text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>{dict.install.docsLink}</span>
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </a>
              <a
                href={SITE_CONFIG.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1 text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>{dict.install.githubLink}</span>
                <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                <span className="sr-only"> {common.nav.externalHint}</span>
              </a>
              <a
                href={privacyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1 text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>{dict.install.privacyLink}</span>
                <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                <span className="sr-only"> {common.nav.externalHint}</span>
              </a>
            </CardFooter>
          </Card>

          <div className="mt-14 border-t border-border pt-12">
            <div className="max-w-2xl">
              <h3 className="text-lg font-semibold tracking-[-0.01em] text-foreground">
                {dict.install.trajectoryHeading}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-pretty">
                {dict.install.trajectoryLead}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {dict.install.tiers.map((tier, index) => {
                const isHighlight = index === 0;

                return (
                  <Card
                    key={tier.title}
                    className={cn(
                      'flex flex-col justify-between',
                      isHighlight && 'ring-foreground/20',
                    )}
                  >
                    <CardHeader className="gap-2">
                      <Badge variant={isHighlight ? 'default' : 'secondary'} className="font-mono">
                        {tier.status}
                      </Badge>
                      <CardTitle className="mt-1 text-base">{tier.title}</CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1">
                      <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                        {tier.body}
                      </p>
                    </CardContent>
                    <CardFooter className="font-mono text-xs text-muted-foreground">
                      {tier.footnote}
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
