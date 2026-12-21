import type { RuleCatalogEntry } from './catalog.ts';

export const DESIGN_DRIFT_AND_SLOP_RULES: readonly RuleCatalogEntry[] = [
  {
    id: 'design-drift/color-token-bypass',
    group: 'design-drift',
    category: 'design-drift',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Color 4',
        title: 'OKLCH Color Notation',
        url: 'https://www.w3.org/TR/css-color-4/#ok-lab-ok-lch',
      },
      {
        source: 'W3C',
        code: 'CSS Custom Properties 1',
        title: 'CSS Custom Properties for Cascading Variables',
        url: 'https://www.w3.org/TR/css-variables-1/',
      },
      {
        source: 'MDN',
        title: 'oklch()',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch',
      },
    ],
  },
  {
    id: 'design-drift/typography-drift',
    group: 'design-drift',
    category: 'design-drift',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Fonts 4',
        title: 'CSS Fonts Module Level 4',
        url: 'https://www.w3.org/TR/css-fonts-4/',
      },
      {
        source: 'MDN',
        title: 'font-family',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/font-family',
      },
    ],
  },
  {
    id: 'design-drift/radius-scale-drift',
    group: 'design-drift',
    category: 'design-drift',
    defaultSeverity: 'warn',
    scope: 'inquest-only',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Backgrounds 3',
        title: 'Rounded Corners',
        url: 'https://www.w3.org/TR/css-backgrounds-3/#corners',
      },
      {
        source: 'MDN',
        title: 'border-radius',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/border-radius',
      },
    ],
  },
  {
    id: 'design-drift/forbidden-pattern',
    group: 'design-drift',
    category: 'design-drift',
    defaultSeverity: 'warn',
    scope: 'inquest-only',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Compositing 1',
        title: 'Compositing and Blending Level 1',
        url: 'https://www.w3.org/TR/compositing-1/',
      },
      {
        source: 'W3C',
        code: 'Filter Effects 1',
        title: 'Filter Effects Module Level 1',
        url: 'https://www.w3.org/TR/filter-effects-1/',
      },
      {
        source: 'MDN',
        title: 'backdrop-filter',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter',
      },
    ],
  },
  {
    id: 'slop/placeholder-or-dead-affordance',
    group: 'slop',
    category: 'slop',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'HTML Standard',
        title: 'The a element',
        url: 'https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-a-element',
      },
      {
        source: 'MDN',
        title: '<a>: The Anchor element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/a',
      },
    ],
  },
  {
    id: 'slop/fake-live-telemetry',
    group: 'slop',
    category: 'slop',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 2.2.2',
        title: 'Pause, Stop, Hide',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/pause-stop-hide.html',
      },
      {
        source: 'WAI-ARIA',
        code: 'status',
        title: 'status role',
        url: 'https://www.w3.org/TR/wai-aria-1.2/#status',
      },
    ],
  },
  {
    id: 'slop/eyebrow-pill-spam',
    group: 'slop',
    category: 'slop',
    defaultSeverity: 'warn',
    scope: 'inquest-only',
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 1.3.1',
        title: 'Info and Relationships',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/info-and-relationships.html',
      },
      {
        source: 'MDN',
        title: 'text-transform',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/text-transform',
      },
    ],
  },
  {
    id: 'slop/heavy-ai-decoration',
    group: 'slop',
    category: 'slop',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Transitions 1',
        title: 'CSS Transitions',
        url: 'https://www.w3.org/TR/css-transitions-1/',
      },
      {
        source: 'W3C',
        code: 'Filter Effects 1',
        title: 'Filter Effects Module Level 1',
        url: 'https://www.w3.org/TR/filter-effects-1/',
      },
      {
        source: 'MDN',
        title: 'transition-property',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/transition-property',
      },
    ],
  },
];
