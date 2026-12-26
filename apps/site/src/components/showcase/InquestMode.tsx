import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/locales';
import { cn } from '@/lib/utils';
import { THEME_PRESETS, type ShowcaseDefect } from './fixtures';
import { MockCheckoutPage } from './MockCheckoutPage';
import { getShowcaseDefects, getShowcaseUiCopy } from './showcase-copy';

export interface InquestModeProps {
  readonly locale?: Locale;
  readonly prefersReducedMotion?: boolean;
}

function getDefaultPreset() {
  const preset = THEME_PRESETS[0];

  if (!preset) {
    throw new Error('THEME_PRESETS must include a default preset.');
  }

  return preset;
}

const DEFAULT_PRESET = getDefaultPreset();
const SCAN_DURATION_MS = 450;

function resolvesReducedMotion(explicit?: boolean) {
  if (explicit !== undefined) {
    return explicit;
  }

  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }

  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function FindingRow({
  defect,
  focused,
  vetoBadge,
  warnBadge,
  onSelect,
}: {
  defect: ShowcaseDefect;
  focused: boolean;
  vetoBadge: string;
  warnBadge: string;
  onSelect: (id: string) => void;
}) {
  const isVeto = defect.severity === 'veto';

  return (
    <button
      type="button"
      onClick={() => onSelect(defect.id)}
      aria-pressed={focused}
      className={cn(
        'flex min-h-[44px] w-full cursor-pointer flex-col gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        focused
          ? isVeto
            ? 'border-destructive/50 bg-destructive/10'
            : 'border-amber-500/50 bg-amber-500/10'
          : 'border-border bg-background hover:bg-muted/50',
      )}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Badge
            variant={isVeto ? 'destructive' : 'outline'}
            className={cn(
              'h-5 shrink-0 rounded-md px-1.5 font-mono text-xs font-semibold tabular-nums',
              !isVeto && 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
            )}
          >
            #{defect.badgeNumber}
          </Badge>
          <span className="truncate font-mono text-xs font-medium text-foreground">
            {defect.id}
          </span>
        </div>
        <span
          className={cn(
            'shrink-0 font-mono text-xs font-semibold uppercase',
            isVeto ? 'text-destructive' : 'text-amber-700 dark:text-amber-400',
          )}
        >
          {isVeto ? vetoBadge : warnBadge}
        </span>
      </div>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        {defect.measurement}
      </span>
    </button>
  );
}

export function InquestMode({ locale = 'en', prefersReducedMotion }: InquestModeProps) {
  const [defectsVisible, setDefectsVisible] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [focusedDefectId, setFocusedDefectId] = useState<string | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const ui = getShowcaseUiCopy(locale).inquest;
  const defects = getShowcaseDefects(locale);
  const focusedDefect = defects.find((defect) => defect.id === focusedDefectId) ?? null;

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current);
        timerRef.current = undefined;
      }
    };
  }, []);

  function clearPendingTimer() {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }

  function handleClear() {
    clearPendingTimer();
    setScanning(false);
    setDefectsVisible(false);
    setFocusedDefectId(null);
  }

  function handleRunInquest() {
    clearPendingTimer();

    if (resolvesReducedMotion(prefersReducedMotion)) {
      setScanning(false);
      setDefectsVisible(true);

      return;
    }

    setScanning(true);
    setDefectsVisible(false);

    timerRef.current = window.setTimeout(() => {
      setScanning(false);
      setDefectsVisible(true);
      timerRef.current = undefined;
    }, SCAN_DURATION_MS);
  }

  function handleFocusDefect(id: string) {
    clearPendingTimer();
    setScanning(false);
    setDefectsVisible(true);
    setFocusedDefectId(id);
  }

  return (
    <div className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 p-4 sm:p-5">
        <MockCheckoutPage
          locale={locale}
          mode="inquest"
          defectsVisible={defectsVisible}
          focusedDefectId={focusedDefectId}
          onFocusDefect={handleFocusDefect}
          scanning={scanning}
          pinnedProbeId={null}
          hoveredProbeId={null}
          themePreset={DEFAULT_PRESET}
          comparingOriginal={false}
          fixedLayout={false}
        />
      </div>

      <aside
        aria-label={ui.panelAria}
        className="flex min-w-0 flex-col gap-4 border-t border-border bg-muted/30 p-4 lg:border-t-0 lg:border-l"
      >
        <div className="flex flex-col gap-2 border-b border-border pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium text-muted-foreground uppercase">
              {ui.verdictHeading}
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {ui.msAndRules}
            </span>
          </div>
          <p
            data-testid="inquest-verdict"
            aria-live="polite"
            className="font-mono text-sm font-semibold tabular-nums"
          >
            {scanning ? (
              <span className="text-foreground">{ui.scanning}</span>
            ) : defectsVisible ? (
              <span className="text-foreground">
                <span className="text-destructive">{ui.vetoLabel}</span>
                <span className="text-muted-foreground"> · </span>
                <span className="text-amber-700 dark:text-amber-400">{ui.warnLabel}</span>
              </span>
            ) : (
              <span className="text-muted-foreground">{ui.cleared}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="default" size="sm" onClick={handleRunInquest} className="flex-1">
            {ui.runButton}
          </Button>
          <Button variant="outline" size="sm" onClick={handleClear}>
            {ui.clearButton}
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          {defects.map((defect) => (
            <FindingRow
              key={defect.id}
              defect={defect}
              focused={focusedDefectId === defect.id}
              vetoBadge={ui.vetoBadge}
              warnBadge={ui.warnBadge}
              onSelect={handleFocusDefect}
            />
          ))}
        </div>

        {focusedDefect ? (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">{focusedDefect.title}</span>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                #{focusedDefect.badgeNumber}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{focusedDefect.summary}</p>
            <code className="block truncate font-mono text-xs text-foreground">
              {focusedDefect.selector}
            </code>
            <a
              href={focusedDefect.standardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex w-fit items-center gap-1 font-mono text-xs font-medium text-foreground underline underline-offset-4 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {focusedDefect.standardLabel} ↗<span className="sr-only"> {ui.externalHint}</span>
            </a>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{ui.emptyHint}</p>
        )}
      </aside>
    </div>
  );
}
