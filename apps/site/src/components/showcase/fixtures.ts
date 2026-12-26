import { RULE_ITEMS, type RuleItem } from '@/data/rules';

export type ShowcaseModeId = 'inquest' | 'probe' | 'theme' | 'mcp';

export interface ShowcaseDefect {
  readonly id: RuleItem['id'];
  readonly severity: RuleItem['severity'];
  readonly badgeNumber: 1 | 2 | 3 | 4;
  readonly targetKey: 'overflow' | 'occlusion' | 'clipping' | 'contrast';
  readonly title: string;
  readonly selector: string;
  readonly measurement: string;
  readonly summary: string;
  readonly standardLabel: string;
  readonly standardUrl: string;
}

interface ProbeTarget {
  readonly id: 'probe-heading' | 'probe-email' | 'probe-tax-note' | 'probe-cta' | 'probe-summary';
  readonly label: string;
  readonly selector: string;
  readonly role: string;
  readonly boxModel: {
    readonly width: string;
    readonly height: string;
    readonly padding: string;
    readonly margin: string;
    readonly border: string;
  };
  readonly spacing: {
    readonly gap: string;
    readonly toNext: string;
    readonly rhythm: string;
  };
  readonly typography: {
    readonly font: string;
    readonly size: string;
    readonly weight: string;
    readonly lineHeight: string;
  };
  readonly contrast: {
    readonly ratio: string;
    readonly foreground: string;
    readonly background: string;
    readonly status: 'pass' | 'warn';
  };
  readonly diagnostic: string;
  readonly ruleId?: RuleItem['id'];
}

interface ThemeContrastBadge {
  readonly label: string;
  readonly ratio: string;
  readonly level: 'AA' | 'AAA';
  readonly foreground: string;
  readonly background: string;
}

interface ThemePreset {
  readonly id: 'obsidian-meridian' | 'editorial-paper' | 'slate-studio';
  readonly name: string;
  readonly description: string;
  readonly swatches: readonly [string, string, string];
  readonly cssVars: Readonly<Record<string, string>>;
  readonly contrastBadges: readonly ThemeContrastBadge[];
  readonly rootCss: string;
}

interface McpLoopStep {
  readonly id: 'inspect' | 'patch' | 'verify';
  readonly stepNumber: 1 | 2 | 3;
  readonly label: string;
  readonly toolCall: string;
  readonly summary: string;
  readonly codeSnippet: string;
  readonly verdictLabel: string;
  readonly verdictTone: 'veto' | 'warn' | 'pass';
  readonly fixedLayout: boolean;
  readonly defectsVisible: boolean;
}

function requireRule(ruleId: RuleItem['id']) {
  const rule = RULE_ITEMS.find((item) => item.id === ruleId);

  if (!rule) {
    throw new Error(`Missing canonical rule in RULE_ITEMS: ${ruleId}`);
  }

  return rule;
}

function buildDefect(
  ruleId: RuleItem['id'],
  details: Pick<
    ShowcaseDefect,
    'badgeNumber' | 'targetKey' | 'selector' | 'measurement' | 'summary'
  >,
) {
  const rule = requireRule(ruleId);
  const primaryStandard = rule.standards[0];

  if (!primaryStandard) {
    throw new Error(`Rule missing primary standard reference: ${ruleId}`);
  }

  const standardLabel = primaryStandard.code
    ? `${primaryStandard.source} ${primaryStandard.code}`
    : `${primaryStandard.source} ${primaryStandard.title}`;

  return {
    id: rule.id,
    severity: rule.severity,
    badgeNumber: details.badgeNumber,
    targetKey: details.targetKey,
    title: rule.title,
    selector: details.selector,
    measurement: details.measurement,
    summary: details.summary,
    standardLabel,
    standardUrl: primaryStandard.url,
  } satisfies ShowcaseDefect;
}

function formatRootCss(vars: Readonly<Record<string, string>>) {
  const lines = Object.entries(vars).map(([token, value]) => `  ${token}: ${value};`);

  return `:root {\n${lines.join('\n')}\n}`;
}

export const SHOWCASE_DEFECTS: readonly ShowcaseDefect[] = [
  buildDefect('layout/horizontal-overflow', {
    badgeNumber: 1,
    targetKey: 'overflow',
    selector: '.order-summary .sku-badge',
    measurement: '+28px past container edge',
    summary: 'Wide SKU metadata extends beyond the summary card boundary.',
  }),
  buildDefect('layout/hit-test-occlusion', {
    badgeNumber: 2,
    targetKey: 'occlusion',
    selector: 'button.checkout-cta',
    measurement: '34% hit area intercepted',
    summary: 'Floating support toast overlaps the bottom-right corner of the primary CTA.',
  }),
  buildDefect('layout/silent-text-clipping', {
    badgeNumber: 3,
    targetKey: 'clipping',
    selector: '.promo-code-chip',
    measurement: '84px clipped with no ellipsis',
    summary: 'Fixed-width coupon box cuts off the launch code silently without wrapping.',
  }),
  buildDefect('style/low-contrast', {
    badgeNumber: 4,
    targetKey: 'contrast',
    selector: '.tax-billing-note',
    measurement: '2.85:1 vs 4.5:1 AA minimum',
    summary: 'Secondary VAT notice falls below readable normal-text contrast on obsidian.',
  }),
];

export const PROBE_TARGETS: readonly ProbeTarget[] = [
  {
    id: 'probe-heading',
    label: 'Checkout heading',
    selector: 'h3.checkout-title',
    role: 'heading',
    boxModel: {
      width: '412px',
      height: '28px',
      padding: '0px',
      margin: '0 0 4px',
      border: '0px',
    },
    spacing: {
      gap: '0px',
      toNext: '16px to billing email',
      rhythm: 'Aligned to 4px grid',
    },
    typography: {
      font: 'Inter Variable',
      size: '20px',
      weight: '600',
      lineHeight: '28px (1.4)',
    },
    contrast: {
      ratio: '16.01:1',
      foreground: '#F3F2EE',
      background: '#15171C',
      status: 'pass',
    },
    diagnostic: 'Strong heading scale and AAA foreground contrast.',
  },
  {
    id: 'probe-email',
    label: 'Billing email field',
    selector: 'input#billing-email',
    role: 'textbox',
    boxModel: {
      width: '412px',
      height: '44px',
      padding: '10px 12px',
      margin: '0px',
      border: '1px solid',
    },
    spacing: {
      gap: '6px label-to-input',
      toNext: '12px to coupon row',
      rhythm: 'Meets 44px touch target',
    },
    typography: {
      font: 'JetBrains Mono',
      size: '13px',
      weight: '400',
      lineHeight: '20px (1.54)',
    },
    contrast: {
      ratio: '14.72:1',
      foreground: '#F3F2EE',
      background: '#1C1F26',
      status: 'pass',
    },
    diagnostic: 'Programmatic label bound via for/id; legible monospace input.',
  },
  {
    id: 'probe-tax-note',
    label: 'VAT billing notice',
    selector: 'p.tax-billing-note',
    role: 'note',
    boxModel: {
      width: '412px',
      height: '18px',
      padding: '0px',
      margin: '0px',
      border: '0px',
    },
    spacing: {
      gap: '0px',
      toNext: '16px to CTA button',
      rhythm: 'Aligned to 4px grid',
    },
    typography: {
      font: 'Inter Variable',
      size: '12px',
      weight: '400',
      lineHeight: '18px (1.5)',
    },
    contrast: {
      ratio: '2.85:1',
      foreground: '#5C606B',
      background: '#15171C',
      status: 'warn',
    },
    diagnostic: 'Fails WCAG 2.1 SC 1.4.3 (4.5:1 AA minimum for normal text).',
    ruleId: 'style/low-contrast',
  },
  {
    id: 'probe-cta',
    label: 'Complete Purchase CTA',
    selector: 'button.checkout-cta',
    role: 'button',
    boxModel: {
      width: '248px',
      height: '44px',
      padding: '0 20px',
      margin: '0px',
      border: '0px',
    },
    spacing: {
      gap: '8px',
      toNext: '0px (occluded corner)',
      rhythm: 'Meets 44px height',
    },
    typography: {
      font: 'Inter Variable',
      size: '14px',
      weight: '600',
      lineHeight: '20px (1.43)',
    },
    contrast: {
      ratio: '5.30:1',
      foreground: '#0F1013',
      background: '#EA5444',
      status: 'pass',
    },
    diagnostic: '34% hit-test overlap detected from floating support toast.',
    ruleId: 'layout/hit-test-occlusion',
  },
  {
    id: 'probe-summary',
    label: 'Order summary card',
    selector: 'aside.order-summary',
    role: 'region',
    boxModel: {
      width: '220px',
      height: '186px',
      padding: '16px',
      margin: '0px',
      border: '1px solid',
    },
    spacing: {
      gap: '10px row gap',
      toNext: '0px outer rail',
      rhythm: 'SKU badge +28px overflow',
    },
    typography: {
      font: 'JetBrains Mono',
      size: '12px',
      weight: '500',
      lineHeight: '16px (1.33)',
    },
    contrast: {
      ratio: '6.55:1',
      foreground: '#A0A3AD',
      background: '#1C1F26',
      status: 'pass',
    },
    diagnostic: 'Inner SKU badge pushes past right edge of card container.',
    ruleId: 'layout/horizontal-overflow',
  },
];

const OBSIDIAN_VARS = {
  '--mc-bg': '#0F1013',
  '--mc-surface': '#15171C',
  '--mc-elevated': '#1C1F26',
  '--mc-ink': '#F3F2EE',
  '--mc-muted': '#A0A3AD',
  '--mc-border': 'rgba(243, 242, 238, 0.10)',
  '--mc-accent': '#EA5444',
  '--mc-accent-ink': '#0F1013',
} as const;

const PAPER_VARS = {
  '--mc-bg': '#F6F3EC',
  '--mc-surface': '#EFEBE1',
  '--mc-elevated': '#FFFFFF',
  '--mc-ink': '#16171A',
  '--mc-muted': '#52555E',
  '--mc-border': 'rgba(22, 23, 26, 0.12)',
  '--mc-accent': '#B83326',
  '--mc-accent-ink': '#FFFFFF',
} as const;

const SLATE_VARS = {
  '--mc-bg': '#14181F',
  '--mc-surface': '#1B212A',
  '--mc-elevated': '#232B36',
  '--mc-ink': '#EDF1F6',
  '--mc-muted': '#A6B1BF',
  '--mc-border': 'rgba(237, 241, 246, 0.11)',
  '--mc-accent': '#6B9AC4',
  '--mc-accent-ink': '#14181F',
} as const;

function makeBadge(
  label: string,
  ratio: string,
  level: 'AA' | 'AAA',
  foreground: string,
  background: string,
) {
  return { label, ratio, level, foreground, background } satisfies ThemeContrastBadge;
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'obsidian-meridian',
    name: 'Obsidian Meridian',
    description: 'High-contrast dark drafting surface with vermilion action ink.',
    swatches: ['#0F1013', '#F3F2EE', '#EA5444'],
    cssVars: OBSIDIAN_VARS,
    contrastBadges: [
      makeBadge('Body text', '16.01:1', 'AAA', '#F3F2EE', '#15171C'),
      makeBadge('Secondary', '7.12:1', 'AAA', '#A0A3AD', '#15171C'),
      makeBadge('Primary CTA', '5.30:1', 'AA', '#0F1013', '#EA5444'),
    ],
    rootCss: formatRootCss(OBSIDIAN_VARS),
  },
  {
    id: 'editorial-paper',
    name: 'Editorial Paper',
    description: 'Warm archival light sheet tuned for extended daytime review.',
    swatches: ['#F6F3EC', '#16171A', '#B83326'],
    cssVars: PAPER_VARS,
    contrastBadges: [
      makeBadge('Body text', '15.06:1', 'AAA', '#16171A', '#EFEBE1'),
      makeBadge('Secondary', '6.26:1', 'AA', '#52555E', '#EFEBE1'),
      makeBadge('Primary CTA', '5.93:1', 'AA', '#FFFFFF', '#B83326'),
    ],
    rootCss: formatRootCss(PAPER_VARS),
  },
  {
    id: 'slate-studio',
    name: 'Slate Studio',
    description: 'Cool graphite studio palette paired with muted steel controls.',
    swatches: ['#14181F', '#EDF1F6', '#6B9AC4'],
    cssVars: SLATE_VARS,
    contrastBadges: [
      makeBadge('Body text', '14.27:1', 'AAA', '#EDF1F6', '#1B212A'),
      makeBadge('Secondary', '7.45:1', 'AAA', '#A6B1BF', '#1B212A'),
      makeBadge('Primary CTA', '5.97:1', 'AA', '#14181F', '#6B9AC4'),
    ],
    rootCss: formatRootCss(SLATE_VARS),
  },
];

export const MCP_LOOP_STEPS: readonly McpLoopStep[] = [
  {
    id: 'inspect',
    stepNumber: 1,
    label: 'Inspect',
    toolCall: 'inquest_list_tabs() → inquest_run({ showOverlay: true })',
    summary: `Agent lists active Chrome tabs and runs a ${RULE_ITEMS.length}-rule deterministic layout audit.`,
    codeSnippet: `{
  "tool": "inquest_run",
  "args": { "tabId": 42, "showOverlay": true },
  "verdict": { "veto": 3, "warn": 1, "elapsedMs": 11 }
}`,
    verdictLabel: `3 VETO · 1 WARN · 11ms · ${RULE_ITEMS.length} rules`,
    verdictTone: 'veto',
    fixedLayout: false,
    defectsVisible: true,
  },
  {
    id: 'patch',
    stepNumber: 2,
    label: 'Patch',
    toolCall: 'Patch CSS for 4 flagged checkout selectors',
    summary:
      'Agent removes clipping, docks the overlapping toast, aligns SKU rail, and lifts contrast.',
    codeSnippet: `.sku-badge        { transform: none; max-width: 100%; }
.support-toast    { position: static; margin-top: 8px; }
.promo-code-chip  { max-width: none; overflow-wrap: anywhere; }
.tax-billing-note { color: var(--mc-muted); } /* 7.12:1 AAA */`,
    verdictLabel: '4 rules patched · awaiting re-verify',
    verdictTone: 'warn',
    fixedLayout: false,
    defectsVisible: true,
  },
  {
    id: 'verify',
    stepNumber: 3,
    label: 'Verify',
    toolCall: 'inquest_run({ showOverlay: false })',
    summary:
      'Headless re-verification confirms zero blocking layout defects and clears the overlay.',
    codeSnippet: `{
  "tool": "inquest_run",
  "args": { "tabId": 42, "showOverlay": false },
  "verdict": { "veto": 0, "warn": 0, "status": "VERIFIED" }
}`,
    verdictLabel: '0 VETO · 0 WARN · VERIFIED',
    verdictTone: 'pass',
    fixedLayout: true,
    defectsVisible: false,
  },
];
