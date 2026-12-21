import type { RuleId, Severity } from '../rules.ts';

export interface VerdictDiffEntry {
  fingerprint: string;
  ruleId: RuleId;
  selector: string;
  severity: Severity;
  message: string;
  findingId?: string;
}

export interface VerdictDiff {
  baselineTimestamp: number;
  comparedRuleCount: number;
  skippedRuleCount: number;
  viewportChanged: boolean;
  designSpecChanged: boolean;
  fixedCount: number;
  persistedCount: number;
  regressedCount: number;
  fixed: VerdictDiffEntry[];
  persisted: VerdictDiffEntry[];
  regressed: VerdictDiffEntry[];
}
