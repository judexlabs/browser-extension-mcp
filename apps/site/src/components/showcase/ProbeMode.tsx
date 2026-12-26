import { useState } from 'react';
import type { Locale } from '@/i18n/locales';
import { cn } from '@/lib/utils';
import { THEME_PRESETS } from './fixtures';
import { MockCheckoutPage } from './MockCheckoutPage';
import { getProbeTargets, getShowcaseUiCopy } from './showcase-copy';

export interface ProbeModeProps {
  readonly locale?: Locale;
}

function getDefaultPreset() {
  const preset = THEME_PRESETS[0];

  if (!preset) {
    throw new Error('THEME_PRESETS must include a default preset.');
  }

  return preset;
}

function getDefaultTarget(locale: Locale) {
  const target = getProbeTargets(locale)[0];

  if (!target) {
    throw new Error('PROBE_TARGETS must include at least one target.');
  }

  return target;
}

const DEFAULT_PRESET = getDefaultPreset();

function formatContrastBadge(ratio: string, status: 'pass' | 'warn') {
  if (status !== 'pass') {
    return 'WARN';
  }

  const numericRatio = Number.parseFloat(ratio);

  if (numericRatio >= 7) {
    return 'AAA';
  }

  if (numericRatio >= 4.5) {
    return 'AA';
  }

  return 'WARN';
}

export function ProbeMode({ locale = 'en' }: ProbeModeProps) {
  const [pinnedProbeId, setPinnedProbeId] = useState<string>('probe-heading');
  const [hoveredProbeId, setHoveredProbeId] = useState<string | null>(null);

  const ui = getShowcaseUiCopy(locale).probe;
  const targets = getProbeTargets(locale);
  const defaultTarget = getDefaultTarget(locale);
  const activeId = hoveredProbeId ?? pinnedProbeId;
  const activeTarget = targets.find((target) => target.id === activeId) ?? defaultTarget;
  const isPinnedView = activeTarget.id === pinnedProbeId && hoveredProbeId === null;

  return (
    <div className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 p-4 sm:p-5">
        <MockCheckoutPage
          locale={locale}
          mode="probe"
          defectsVisible={false}
          focusedDefectId={null}
          scanning={false}
          pinnedProbeId={pinnedProbeId}
          hoveredProbeId={hoveredProbeId}
          onHoverProbe={setHoveredProbeId}
          onPinProbe={setPinnedProbeId}
          themePreset={DEFAULT_PRESET}
          comparingOriginal={false}
          fixedLayout={false}
        />
      </div>

      <aside
        data-testid="probe-side-panel"
        aria-label={ui.panelAria}
        className="flex min-w-0 flex-col gap-3.5 border-t border-border bg-muted/30 p-4 lg:border-t-0 lg:border-l"
      >
        <div className="flex flex-col gap-1 border-b border-border pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-muted-foreground uppercase">
              {isPinnedView ? ui.pinnedElement : ui.hoverPreview}
            </span>
            <span className="font-mono text-xs text-muted-foreground">{activeTarget.role}</span>
          </div>
          <p className="text-sm font-semibold text-foreground">{activeTarget.label}</p>
          <code className="truncate font-mono text-xs text-muted-foreground">
            {activeTarget.selector}
          </code>
        </div>

        <section className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3">
          <h4 className="font-mono text-xs font-medium text-muted-foreground uppercase">
            {ui.boxModel}
          </h4>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
            <dt className="text-muted-foreground">{ui.size}</dt>
            <dd className="text-right text-foreground">
              {activeTarget.boxModel.width} × {activeTarget.boxModel.height}
            </dd>
            <dt className="text-muted-foreground">{ui.padding}</dt>
            <dd className="text-right text-foreground">{activeTarget.boxModel.padding}</dd>
            <dt className="text-muted-foreground">{ui.margin}</dt>
            <dd className="text-right text-foreground">{activeTarget.boxModel.margin}</dd>
            <dt className="text-muted-foreground">{ui.border}</dt>
            <dd className="text-right text-foreground">{activeTarget.boxModel.border}</dd>
          </dl>
        </section>

        <section className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3">
          <h4 className="font-mono text-xs font-medium text-muted-foreground uppercase">
            {ui.spacing}
          </h4>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
            <dt className="text-muted-foreground">{ui.gap}</dt>
            <dd className="text-right text-foreground">{activeTarget.spacing.gap}</dd>
            <dt className="text-muted-foreground">{ui.next}</dt>
            <dd className="text-right text-foreground">{activeTarget.spacing.toNext}</dd>
            <dt className="text-muted-foreground">{ui.grid}</dt>
            <dd className="text-right text-foreground">{activeTarget.spacing.rhythm}</dd>
          </dl>
        </section>

        <section className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3">
          <h4 className="font-mono text-xs font-medium text-muted-foreground uppercase">
            {ui.typography}
          </h4>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
            <dt className="text-muted-foreground">{ui.family}</dt>
            <dd className="truncate text-right text-foreground">{activeTarget.typography.font}</dd>
            <dt className="text-muted-foreground">{ui.fontSize}</dt>
            <dd className="text-right text-foreground">
              {activeTarget.typography.size} / {activeTarget.typography.weight}
            </dd>
            <dt className="text-muted-foreground">{ui.line}</dt>
            <dd className="text-right text-foreground">{activeTarget.typography.lineHeight}</dd>
          </dl>
        </section>

        <section className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-mono text-xs font-medium text-muted-foreground uppercase">
              {ui.contrast}
            </h4>
            <span
              className={cn(
                'font-mono text-xs font-semibold tabular-nums',
                activeTarget.contrast.status === 'pass'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400',
              )}
            >
              {activeTarget.contrast.ratio} ·{' '}
              {formatContrastBadge(activeTarget.contrast.ratio, activeTarget.contrast.status)}
            </span>
          </div>
          <p className="font-mono text-xs text-muted-foreground tabular-nums">
            {activeTarget.contrast.foreground} {ui.onWord} {activeTarget.contrast.background}
          </p>
          <p className="text-xs leading-relaxed text-foreground">{activeTarget.diagnostic}</p>
        </section>
      </aside>
    </div>
  );
}
