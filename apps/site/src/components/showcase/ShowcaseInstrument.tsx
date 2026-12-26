import { useState } from 'react';
import { JudexMark } from '@/components/shell/judex-mark';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Locale } from '@/i18n/locales';
import type { ShowcaseModeId } from './fixtures';
import { InquestMode } from './InquestMode';
import { McpLoopMode } from './McpLoopMode';
import { ProbeMode } from './ProbeMode';
import { getShowcaseUiCopy } from './showcase-copy';
import { ThemeMode } from './ThemeMode';

export interface ShowcaseInstrumentProps {
  readonly locale?: Locale;
  readonly initialMode?: ShowcaseModeId;
  readonly prefersReducedMotion?: boolean;
}

export function ShowcaseInstrument({
  locale = 'en',
  initialMode = 'inquest',
  prefersReducedMotion,
}: ShowcaseInstrumentProps) {
  const [activeMode, setActiveMode] = useState<ShowcaseModeId>(initialMode);
  const copy = getShowcaseUiCopy(locale);

  return (
    <div
      data-testid="showcase-instrument"
      className="relative w-full min-w-0 overflow-hidden rounded-xl border border-border bg-card text-card-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <JudexMark size={16} />
            <span className="font-mono text-xs font-medium tracking-wider text-muted-foreground uppercase">
              Inquest
            </span>
          </div>
          <span aria-hidden="true" className="hidden h-3.5 w-px bg-border sm:inline-block" />
          <span className="truncate rounded-full border border-border bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
            localhost:3000/checkout
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono text-xs text-muted-foreground tabular-nums">
          <span>1280×800</span>
          <span aria-hidden="true" className="hidden text-border sm:inline">
            |
          </span>
          <span className="hidden sm:inline">{copy.desktop}</span>
          <span className="sm:hidden">{copy.responsive}</span>
        </div>
      </div>

      <Tabs
        value={activeMode}
        onValueChange={(value) => setActiveMode(value as ShowcaseModeId)}
        className="gap-0"
      >
        <div className="border-b border-border bg-muted/40 px-2 py-1.5 sm:px-3">
          <TabsList
            aria-label={copy.tabsAria}
            className="min-h-8 max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto"
          >
            {copy.modes.map((tab) => (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="h-7 px-2 font-mono text-xs sm:px-3"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="inquest">
          <InquestMode locale={locale} prefersReducedMotion={prefersReducedMotion} />
        </TabsContent>
        <TabsContent value="probe">
          <ProbeMode locale={locale} />
        </TabsContent>
        <TabsContent value="theme">
          <ThemeMode locale={locale} />
        </TabsContent>
        <TabsContent value="mcp">
          <McpLoopMode locale={locale} prefersReducedMotion={prefersReducedMotion} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
