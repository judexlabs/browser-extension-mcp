import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/i18n/locales';
import { cn } from '@/lib/utils';
import { THEME_PRESETS } from './fixtures';
import { MockCheckoutPage } from './MockCheckoutPage';
import { getMcpLoopSteps, getShowcaseUiCopy } from './showcase-copy';

export interface McpLoopModeProps {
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

function getDefaultStep(locale: Locale) {
  const step = getMcpLoopSteps(locale)[0];

  if (!step) {
    throw new Error('MCP_LOOP_STEPS must include at least one step.');
  }

  return step;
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

export function McpLoopMode({ locale = 'en', prefersReducedMotion }: McpLoopModeProps) {
  const steps = getMcpLoopSteps(locale);
  const defaultStep = getDefaultStep(locale);
  const ui = getShowcaseUiCopy(locale).mcp;

  const [activeStepId, setActiveStepId] = useState<string>(defaultStep.id);
  const [scanning, setScanning] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  const activeStep = steps.find((step) => step.id === activeStepId) ?? defaultStep;

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current);
        timerRef.current = undefined;
      }
    };
  }, []);

  function handleSelectStep(stepId: string) {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }

    setActiveStepId(stepId);

    if (stepId === 'verify' && !resolvesReducedMotion(prefersReducedMotion)) {
      setScanning(true);

      timerRef.current = window.setTimeout(() => {
        setScanning(false);
        timerRef.current = undefined;
      }, SCAN_DURATION_MS);
    } else {
      setScanning(false);
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 p-4 sm:p-5">
        <MockCheckoutPage
          locale={locale}
          mode="mcp"
          defectsVisible={activeStep.defectsVisible}
          focusedDefectId={null}
          scanning={scanning}
          pinnedProbeId={null}
          hoveredProbeId={null}
          themePreset={DEFAULT_PRESET}
          comparingOriginal={false}
          fixedLayout={activeStep.fixedLayout}
        />
      </div>

      <aside
        aria-label={ui.panelAria}
        className="flex min-w-0 flex-col gap-4 border-t border-border bg-muted/30 p-4 lg:border-t-0 lg:border-l"
      >
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs font-medium text-muted-foreground uppercase">
            {ui.heading}
          </span>
          <div className="flex flex-col gap-2">
            {steps.map((step) => {
              const isActive = step.id === activeStep.id;

              return (
                <button
                  key={step.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleSelectStep(step.id)}
                  className={cn(
                    'flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    isActive
                      ? 'border-foreground bg-background font-semibold text-foreground'
                      : 'border-border bg-background/70 text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                  )}
                >
                  <span className="tabular-nums">
                    0{step.stepNumber} {step.label}
                  </span>
                  <span
                    className={cn(
                      'text-xs uppercase',
                      isActive
                        ? step.verdictTone === 'pass'
                          ? scanning
                            ? 'text-muted-foreground'
                            : 'text-foreground'
                          : step.verdictTone === 'warn'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-destructive'
                        : 'text-muted-foreground',
                    )}
                  >
                    {isActive ? ui.activeBadge : ui.stepBadge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <section className="flex flex-col gap-2 border-t border-border pt-3">
          <p className="font-mono text-xs font-medium text-foreground">{activeStep.toolCall}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">{activeStep.summary}</p>
          <p
            data-testid="mcp-verdict"
            aria-live="polite"
            className={cn(
              'rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs font-semibold tabular-nums',
              scanning
                ? 'text-foreground'
                : activeStep.verdictTone === 'pass'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : activeStep.verdictTone === 'warn'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-destructive',
            )}
          >
            {scanning ? ui.scanning : activeStep.verdictLabel}
          </p>
        </section>

        <pre className="overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-foreground">
          {activeStep.codeSnippet}
        </pre>
      </aside>
    </div>
  );
}
