import { DESIGN_DRIFT_AND_SLOP_RULES } from './catalog-design-slop.ts';
import type { RuleGroup } from './groups.ts';
import type { KnownRuleId, RuleCategory, Severity } from './ids.ts';

export type RuleScope = 'inquest-and-probe' | 'inquest-only' | 'probe-only';

export type RuleStandardSource = 'W3C' | 'WCAG' | 'MDN' | 'WAI-ARIA';

export interface RuleStandardRef {
  source: RuleStandardSource;
  code?: string;
  title: string;
  url: string;
}

export interface RuleCatalogEntry {
  id: KnownRuleId;
  group: RuleGroup;
  category: RuleCategory;
  defaultSeverity: Severity;
  scope: RuleScope;
  standards: readonly RuleStandardRef[];
}

export const RULE_CATALOG: readonly RuleCatalogEntry[] = [
  {
    id: 'layout/horizontal-overflow',
    group: 'hard-defects',
    category: 'layout',
    defaultSeverity: 'veto',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Overflow 3',
        title: 'CSS Overflow Module Level 3',
        url: 'https://www.w3.org/TR/css-overflow-3/',
      },
      {
        source: 'WCAG',
        code: '2.1 SC 1.4.10',
        title: 'Reflow',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/reflow.html',
      },
      {
        source: 'MDN',
        title: 'overflow-x',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-x',
      },
    ],
  },
  {
    id: 'layout/silent-text-clipping',
    group: 'hard-defects',
    category: 'layout',
    defaultSeverity: 'veto',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Overflow 3',
        title: 'Overflow Properties',
        url: 'https://www.w3.org/TR/css-overflow-3/#overflow-properties',
      },
      {
        source: 'MDN',
        title: 'text-overflow',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/text-overflow',
      },
      {
        source: 'MDN',
        title: 'line-clamp',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/line-clamp',
      },
    ],
  },
  {
    id: 'layout/hit-test-occlusion',
    group: 'hard-defects',
    category: 'layout',
    defaultSeverity: 'veto',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSSOM View',
        title: 'elementsFromPoint()',
        url: 'https://www.w3.org/TR/cssom-view-1/#dom-document-elementsfrompoint',
      },
      {
        source: 'MDN',
        title: 'pointer-events',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/pointer-events',
      },
      {
        source: 'MDN',
        title: 'Document.elementsFromPoint()',
        url: 'https://developer.mozilla.org/en-US/docs/Web/API/Document/elementsFromPoint',
      },
    ],
  },
  {
    id: 'layout/element-collision',
    group: 'hard-defects',
    category: 'layout',
    defaultSeverity: 'veto',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Box Model 3',
        title: 'CSS Box Model Module Level 3',
        url: 'https://www.w3.org/TR/css-box-3/',
      },
      {
        source: 'MDN',
        title: 'Introduction to the CSS basic box model',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_model/Introduction_to_the_CSS_box_model',
      },
    ],
  },
  {
    id: 'style/low-contrast',
    group: 'visual-order',
    category: 'style',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 1.4.3',
        title: 'Contrast (Minimum)',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html',
      },
      {
        source: 'WCAG',
        code: '2.1 SC 1.4.6',
        title: 'Contrast (Enhanced)',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-enhanced.html',
      },
      {
        source: 'MDN',
        title: 'Color contrast',
        url: 'https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Understanding_WCAG/Perceivable/Color_contrast',
      },
    ],
  },
  {
    id: 'layout/distorted-image',
    group: 'visual-order',
    category: 'layout',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Images 3',
        title: 'object-fit',
        url: 'https://www.w3.org/TR/css-images-3/#the-object-fit',
      },
      {
        source: 'MDN',
        title: 'object-fit',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/object-fit',
      },
      {
        source: 'MDN',
        title: 'aspect-ratio',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/aspect-ratio',
      },
    ],
  },
  {
    id: 'style/palette-disorder',
    group: 'visual-order',
    category: 'style',
    defaultSeverity: 'warn',
    scope: 'inquest-only',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Color 4',
        title: 'OKLCH Color Notation',
        url: 'https://www.w3.org/TR/css-color-4/#ok-lab-ok-lch',
      },
      {
        source: 'MDN',
        title: 'oklch()',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch',
      },
    ],
  },
  {
    id: 'layout/spacing-rhythm',
    group: 'visual-order',
    category: 'layout',
    defaultSeverity: 'warn',
    scope: 'inquest-only',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Box Alignment 3',
        title: 'Gaps Between Boxes',
        url: 'https://www.w3.org/TR/css-align-3/#gaps',
      },
      {
        source: 'MDN',
        title: 'gap',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/gap',
      },
    ],
  },
  {
    id: 'layout/micro-misalignment',
    group: 'visual-order',
    category: 'layout',
    defaultSeverity: 'warn',
    scope: 'inquest-only',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Box Alignment 3',
        title: 'CSS Box Alignment Module Level 3',
        url: 'https://www.w3.org/TR/css-align-3/',
      },
      {
        source: 'MDN',
        title: 'CSS Box Alignment',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_alignment',
      },
    ],
  },
  {
    id: 'style/weak-hierarchy',
    group: 'visual-order',
    category: 'style',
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
        source: 'WCAG',
        code: '2.1 SC 2.4.6',
        title: 'Headings and Labels',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/headings-and-labels.html',
      },
      {
        source: 'MDN',
        title: 'Heading elements (<h1>–<h6>)',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/Heading_Elements',
      },
    ],
  },
  {
    id: 'layout/small-touch-target',
    group: 'interaction-craft',
    category: 'layout',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'WCAG',
        code: '2.2 SC 2.5.8',
        title: 'Target Size (Minimum)',
        url: 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
      },
      {
        source: 'WCAG',
        code: '2.2 SC 2.5.5',
        title: 'Target Size (Enhanced)',
        url: 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html',
      },
      {
        source: 'MDN',
        title: 'Target size',
        url: 'https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Understanding_WCAG/Operable#target_size_minimum',
      },
    ],
  },
  {
    id: 'layout/stacking-z-index',
    group: 'interaction-craft',
    category: 'layout',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'W3C',
        code: 'CSS Positioned Layout 3',
        title: 'z-index',
        url: 'https://www.w3.org/TR/css-position-3/#z-index',
      },
      {
        source: 'MDN',
        title: 'Stacking context',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_positioned_layout/Understanding_z-index/Stacking_context',
      },
      {
        source: 'MDN',
        title: 'z-index',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/z-index',
      },
    ],
  },
  {
    id: 'interaction/missing-state-feedback',
    group: 'interaction-craft',
    category: 'interaction',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 2.4.7',
        title: 'Focus Visible',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/focus-visible.html',
      },
      {
        source: 'MDN',
        title: ':focus-visible',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible',
      },
      {
        source: 'MDN',
        title: ':hover',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/:hover',
      },
    ],
  },
  {
    id: 'interaction/form-usability',
    group: 'interaction-craft',
    category: 'interaction',
    defaultSeverity: 'warn',
    scope: 'inquest-and-probe',
    standards: [
      {
        source: 'WCAG',
        code: '2.1 SC 3.3.2',
        title: 'Labels or Instructions',
        url: 'https://www.w3.org/WAI/WCAG21/Understanding/labels-or-instructions.html',
      },
      {
        source: 'WAI-ARIA',
        code: 'APG',
        title: 'Accessible Names and Descriptions',
        url: 'https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/',
      },
      {
        source: 'MDN',
        title: '<label>: The Label element',
        url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/label',
      },
    ],
  },
  ...DESIGN_DRIFT_AND_SLOP_RULES,
];

const RULE_CATALOG_BY_ID = new Map<string, RuleCatalogEntry>(
  RULE_CATALOG.map((entry) => [entry.id, entry]),
);

export function getRuleCatalogEntry(ruleId: string) {
  return RULE_CATALOG_BY_ID.get(ruleId);
}
