import {
  formatDesignSpecForAgent,
  formatReviewNotesForAgent,
  type ComponentSourceHint,
  type DesignSpecRpcResult,
  type McpResolvedTab,
  type ReviewNotesRpcResult,
  type VerdictDiff,
} from '@judexlabs/browser-extension-protocol';

export function formatTabHeader(resolvedTab: McpResolvedTab) {
  const activeTag = resolvedTab.active ? 'active' : 'background';

  return `> Tab \`${resolvedTab.tabId}\` (${activeTag}): ${resolvedTab.title || '(untitled)'} — ${resolvedTab.url}`;
}

export function formatSourceHintCompact(hint: ComponentSourceHint) {
  if (hint.filePath === undefined || hint.filePath.length === 0) {
    return `${hint.componentName} (${hint.framework}, ${hint.sourceConfidence})`;
  }

  const linePart = hint.line !== undefined ? `:${hint.line}` : '';
  const columnPart = hint.line !== undefined && hint.column !== undefined ? `:${hint.column}` : '';

  return `${hint.componentName} · \`${hint.filePath}${linePart}${columnPart}\``;
}

export function formatVerdictDiffLines(diff: VerdictDiff) {
  const flags = [
    diff.viewportChanged ? 'viewport changed' : null,
    diff.designSpecChanged ? 'design spec changed' : null,
  ]
    .filter((flag): flag is string => flag !== null)
    .join(', ');

  const flagsSuffix = flags.length > 0 ? ` — ${flags}` : '';

  const lines = [
    `- **Diff:** fixed: ${diff.fixedCount}, persisted: ${diff.persistedCount}, regressed: ${diff.regressedCount} (compared ${diff.comparedRuleCount} rule(s), skipped ${diff.skippedRuleCount})${flagsSuffix}`,
  ];

  if (diff.regressed.length > 0) {
    lines.push(
      `  - Regressed: ${diff.regressed.map((entry) => `\`${entry.ruleId}\` (\`${entry.selector}\`)`).join(', ')}`,
    );
  }

  if (diff.fixed.length > 0) {
    lines.push(
      `  - Fixed: ${diff.fixed.map((entry) => `\`${entry.ruleId}\` (\`${entry.selector}\`)`).join(', ')}`,
    );
  }

  return lines;
}

export function formatDesignSpecMarkdown(result: DesignSpecRpcResult, resolvedTab: McpResolvedTab) {
  const sections = [
    formatTabHeader(resolvedTab),
    formatDesignSpecForAgent(result.spec, result.summary),
  ];

  if (result.warnings !== undefined && result.warnings.length > 0) {
    sections.push(['### Warnings', ...result.warnings.map((warning) => `- ${warning}`)].join('\n'));
  }

  return sections.join('\n\n');
}

export function formatReviewNotesMarkdown(
  result: ReviewNotesRpcResult,
  resolvedTab: McpResolvedTab,
) {
  const header = [
    formatTabHeader(resolvedTab),
    `- **Route:** \`${result.routeKey}\` — open: ${result.summary.openCount}, resolved: ${result.summary.resolvedCount}, total: ${result.summary.total}`,
  ].join('\n');

  return [header, formatReviewNotesForAgent(result.notes)].join('\n\n');
}
