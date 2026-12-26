import { useState } from 'react';
import { CopyButton } from '@/components/shell/copy-button';
import { Button } from '@/components/ui/button';
import { getCommonDictionary } from '@/i18n/dictionaries/common';
import type { Locale } from '@/i18n/locales';
import { cn } from '@/lib/utils';
import { MockCheckoutPage } from './MockCheckoutPage';
import { getShowcaseUiCopy, getThemePresets } from './showcase-copy';

export interface ThemeModeProps {
  readonly locale?: Locale;
}

function getDefaultPreset(locale: Locale) {
  const preset = getThemePresets(locale)[0];

  if (!preset) {
    throw new Error('THEME_PRESETS must include at least one preset.');
  }

  return preset;
}

export function ThemeMode({ locale = 'en' }: ThemeModeProps) {
  const presets = getThemePresets(locale);
  const defaultPreset = getDefaultPreset(locale);
  const ui = getShowcaseUiCopy(locale).theme;
  const common = getCommonDictionary(locale);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [comparingOriginal, setComparingOriginal] = useState(false);

  const selectedPreset = presets.find((preset) => preset.id === selectedPresetId) ?? defaultPreset;

  function handleSelectPreset(presetId: string) {
    setSelectedPresetId(presetId);
    setComparingOriginal(false);
  }

  return (
    <div className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 p-4 sm:p-5">
        <MockCheckoutPage
          locale={locale}
          mode="theme"
          defectsVisible={false}
          focusedDefectId={null}
          scanning={false}
          pinnedProbeId={null}
          hoveredProbeId={null}
          themePreset={selectedPreset}
          comparingOriginal={comparingOriginal}
          fixedLayout={true}
        />
      </div>

      <aside
        aria-label={ui.panelAria}
        className="flex min-w-0 flex-col gap-4 border-t border-border bg-muted/30 p-4 lg:border-t-0 lg:border-l"
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-muted-foreground uppercase">
              {ui.presetsHeading}
            </span>
            <Button
              variant={comparingOriginal ? 'default' : 'secondary'}
              size="sm"
              aria-pressed={comparingOriginal}
              onClick={() => setComparingOriginal((current) => !current)}
            >
              {ui.compareOriginal}
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            {presets.map((preset) => {
              const isSelected = preset.id === selectedPreset.id;

              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectPreset(preset.id)}
                  className={cn(
                    'flex min-h-[44px] w-full cursor-pointer flex-col gap-1.5 rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    isSelected
                      ? 'border-foreground bg-background'
                      : 'border-border bg-background/70 hover:bg-muted/50',
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{preset.name}</span>
                    <span className="flex items-center gap-1" aria-hidden="true">
                      {preset.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-3.5 w-3.5 rounded-xs border border-border"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">{preset.description}</span>
                </button>
              );
            })}
          </div>
        </div>

        <section className="flex flex-col gap-2 border-t border-border pt-3">
          <h4 className="font-mono text-xs font-medium text-muted-foreground uppercase">
            {ui.contrastGuards}
          </h4>
          <div className="flex flex-col gap-1.5">
            {selectedPreset.contrastBadges.map((badge) => (
              <div
                key={badge.label}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs tabular-nums"
              >
                <span className="text-muted-foreground">{badge.label}</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {badge.ratio} · {badge.level}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-2 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-2 pt-2">
            <h4 className="font-mono text-xs font-medium text-muted-foreground uppercase">
              {ui.rootCss}
            </h4>
            <CopyButton
              text={selectedPreset.rootCss}
              label={ui.copyCss}
              copiedLabel={ui.copied}
              errorLabel={common.copy.error}
            />
          </div>
          <pre
            data-testid="theme-root-css"
            className="overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground"
          >
            {selectedPreset.rootCss}
          </pre>
        </section>
      </aside>
    </div>
  );
}
