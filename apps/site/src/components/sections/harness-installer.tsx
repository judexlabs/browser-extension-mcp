import { CopyButton } from '@/components/shell/copy-button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SITE_CONFIG } from '@/config/site';
import { HARNESS_INSTALL_TABS, UNIVERSAL_INSTALL_PROMPT } from '@/data/harness-install';
import { getCommonDictionary } from '@/i18n/dictionaries/common';
import { getInquestDictionary } from '@/i18n/dictionaries/inquest';
import type { Locale } from '@/i18n/locales';

export type McpPackageStatus = 'unpublished' | 'published';

export interface HarnessInstallerProps {
  readonly locale: Locale;
  readonly packageStatus?: McpPackageStatus;
}

const DEFAULT_TAB_ID = HARNESS_INSTALL_TABS[0]?.id ?? 'antigravity';

export function HarnessInstaller({ locale, packageStatus = 'published' }: HarnessInstallerProps) {
  const common = getCommonDictionary(locale);
  const dict = getInquestDictionary(locale).installer;

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-foreground">{dict.universalTitle}</h4>
              <p className="mt-0.5 text-xs text-muted-foreground">{dict.universalDescription}</p>
            </div>
            <CopyButton
              text={UNIVERSAL_INSTALL_PROMPT}
              label={dict.copyPrompt}
              copiedLabel={common.copy.copied}
              errorLabel={common.copy.error}
            />
          </div>

          <pre className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-3.5 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground">
            <code>{UNIVERSAL_INSTALL_PROMPT}</code>
          </pre>
        </CardContent>
      </Card>

      <div className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
        <Tabs defaultValue={DEFAULT_TAB_ID} className="gap-0">
          <div className="border-b border-border bg-muted/40 px-2 py-1.5 sm:px-3">
            <TabsList
              aria-label={dict.tabsAria}
              className="min-h-8 max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto"
            >
              {HARNESS_INSTALL_TABS.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id} className="h-7 px-2 font-mono text-xs">
                  {dict.tabs[tab.id].label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {HARNESS_INSTALL_TABS.map((tab) => {
            const tabCopy = dict.tabs[tab.id];
            const note = 'note' in tabCopy ? tabCopy.note : undefined;
            const secondaryLabel =
              'secondaryLabel' in tabCopy ? tabCopy.secondaryLabel : tab.secondaryLabel;
            const configLabel = 'configLabel' in tabCopy ? tabCopy.configLabel : tab.configLabel;

            return (
              <TabsContent key={tab.id} value={tab.id} keepMounted>
                <div className="flex flex-col gap-4 p-4 pt-5 sm:p-5 sm:pt-6">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-xs font-medium text-muted-foreground">
                        {dict.installCommandPrefix}
                        {tabCopy.label}
                      </span>
                      <CopyButton
                        text={tab.command}
                        label={dict.copyCommand}
                        copiedLabel={common.copy.copied}
                        errorLabel={common.copy.error}
                      />
                    </div>
                    <pre
                      tabIndex={0}
                      role="region"
                      aria-label={`${tabCopy.label}${dict.commandRegionSuffix}`}
                      className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-3.5 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <code>{tab.command}</code>
                    </pre>
                    {note && (
                      <p className="text-xs leading-relaxed text-muted-foreground">{note}</p>
                    )}
                  </div>

                  {tab.secondaryCommand && (
                    <div className="flex flex-col gap-2 border-t border-border pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-xs font-medium text-muted-foreground">
                          {secondaryLabel}
                        </span>
                        <CopyButton
                          text={tab.secondaryCommand}
                          label={dict.copyFallback}
                          copiedLabel={common.copy.copied}
                          errorLabel={common.copy.error}
                        />
                      </div>
                      <pre
                        tabIndex={0}
                        role="region"
                        aria-label={`${tabCopy.label}${dict.secondaryRegionSuffix}`}
                        className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-3.5 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        <code>{tab.secondaryCommand}</code>
                      </pre>
                    </div>
                  )}

                  {tab.configSnippet && (
                    <div className="flex flex-col gap-2 border-t border-border pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-xs font-medium text-muted-foreground">
                          {configLabel}
                        </span>
                        <CopyButton
                          text={tab.configSnippet}
                          label={dict.copyJson}
                          copiedLabel={common.copy.copied}
                          errorLabel={common.copy.error}
                        />
                      </div>
                      <pre
                        tabIndex={0}
                        role="region"
                        aria-label={`${tabCopy.label}${dict.configRegionSuffix}`}
                        className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-3.5 font-mono text-xs leading-relaxed text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        <code>{tab.configSnippet}</code>
                      </pre>
                    </div>
                  )}
                </div>
              </TabsContent>
            );
          })}
        </Tabs>

        <div className="border-t border-border bg-muted/40 px-4 py-3 font-mono text-xs leading-relaxed text-muted-foreground sm:px-5">
          {dict.footerBeforeLoopback}
          <code className="text-foreground">127.0.0.1</code>
          {dict.footerAfterLoopback}
          <code className="text-foreground">~/.inquest/mcp-bridge.json</code>
          {dict.footerAfterBridge}
        </div>
      </div>

      {packageStatus === 'unpublished' && (
        <aside
          aria-label={dict.preReleaseAria}
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-sm leading-relaxed text-foreground sm:px-5"
        >
          <span className="font-mono text-xs font-semibold tracking-[0.06em] text-amber-700 uppercase dark:text-amber-400">
            {dict.preReleaseLabel}
          </span>
          <span className="mx-2 text-border" aria-hidden="true">
            ·
          </span>
          <span className="text-muted-foreground">
            <code className="font-mono text-xs text-foreground">@judexlabs/inquest-mcp</code>
            {dict.preReleaseBeforeLink}
            <a
              href={SITE_CONFIG.mcpInstallFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs text-foreground underline underline-offset-4 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              INSTALL.md
              <span className="sr-only"> {common.nav.externalHint}</span>
            </a>
            {dict.preReleaseAfterLink}
          </span>
        </aside>
      )}
    </div>
  );
}
