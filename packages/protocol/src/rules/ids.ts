export const KNOWN_RULE_IDS = [
  'layout/horizontal-overflow',
  'layout/silent-text-clipping',
  'layout/hit-test-occlusion',
  'layout/element-collision',
  'style/low-contrast',
  'layout/distorted-image',
  'style/palette-disorder',
  'layout/spacing-rhythm',
  'layout/micro-misalignment',
  'style/weak-hierarchy',
  'layout/small-touch-target',
  'layout/stacking-z-index',
  'interaction/missing-state-feedback',
  'interaction/form-usability',
] as const;

export type KnownRuleId = (typeof KNOWN_RULE_IDS)[number];

export type Severity = 'veto' | 'warn';

export type RuleCategory =
  | 'layout'
  | 'style'
  | 'interaction'
  | 'slop'
  | 'design-drift'
  | 'geo'
  | 'perf';

export type RuleId = KnownRuleId | (string & {});

export type EvidenceValue = string | number | boolean;
