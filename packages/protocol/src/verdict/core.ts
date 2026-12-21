import type { ComponentSourceHint } from '../component-source.ts';
import type { VERDICT_SCHEMA_VERSION } from '../constants.ts';
import type { DesignSpecRef } from '../future.ts';
import type { EvidenceValue, RuleCategory, RuleId, Severity } from '../rules.ts';
import type { VerdictDiff } from './diff.ts';

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export interface Finding {
  id: string;
  fingerprint?: string;
  ruleId: RuleId;
  category: RuleCategory;
  severity: Severity;
  selector: string;
  elementTag: string;
  message: string;
  evidence: Record<string, EvidenceValue>;
  rect: Rect;
  fixHint?: string;
  sourceHint?: ComponentSourceHint;
}

export interface ViewportSnapshot {
  width: number;
  height: number;
  scrollX: number;
  scrollY: number;
  devicePixelRatio: number;
}

export interface VerdictSummary {
  total: number;
  vetoCount: number;
  warnCount: number;
}

export interface Verdict {
  schemaVersion: typeof VERDICT_SCHEMA_VERSION;
  url: string;
  title: string;
  timestamp: number;
  durationMs: number;
  viewport: ViewportSnapshot;
  summary: VerdictSummary;
  findings: Finding[];
  rulesExecuted: RuleId[];
  diff?: VerdictDiff;
  designSpecRef?: DesignSpecRef;
}

export function createEmptyVerdictSummary() {
  return {
    total: 0,
    vetoCount: 0,
    warnCount: 0,
  } satisfies VerdictSummary;
}
