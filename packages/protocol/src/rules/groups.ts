export const ALL_RULE_GROUPS = [
  'hard-defects',
  'visual-order',
  'interaction-craft',
  'design-drift',
  'slop',
] as const;

export type RuleGroup = (typeof ALL_RULE_GROUPS)[number];

export function isRuleGroup(value: unknown): value is RuleGroup {
  return (
    value === 'hard-defects' ||
    value === 'visual-order' ||
    value === 'interaction-craft' ||
    value === 'design-drift' ||
    value === 'slop'
  );
}
