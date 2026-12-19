import type { RuleCategory, RuleId, Severity } from './rules/ids.ts';

export * from './rules/groups.ts';

export * from './rules/ids.ts';

export * from './rules/catalog.ts';

export interface RuleMeta {
  id: RuleId;
  category: RuleCategory;
  defaultSeverity: Severity;
  title: string;
  summary: string;
}
