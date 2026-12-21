import {
  formatAiCritiqueForAgent,
  formatDossierForAgent,
  formatProbeForAgent,
  type ElementProbeRpcResult,
  type McpErrorCode,
  type McpResolvedTab,
  type McpRpcError,
  type McpTabSummary,
  type PageDossier,
  type PageJudgeState,
  type ThemePreviewRpcResult,
  type Verdict,
} from '@judexlabs/browser-extension-protocol';
import {
  formatSourceHintCompact,
  formatTabHeader,
  formatVerdictDiffLines,
} from './formatters-design-review.ts';

const ERROR_HINTS: Record<McpErrorCode, string> = {
  EXTENSION_NOT_CONNECTED:
    'Ensure Chrome is running with the Judex extension loaded, then turn on MCP Bridge in Judex (Popup, Side Panel, or Options #mcp) to auto-pair.',
  AUTH_FAILED:
    'Bridge pairing is out of sync. Open Judex Options #mcp and click Re-pair (or run `npx -y @judexlabs/browser-extension-mcp --reset-pairing`).',
  PAIRING_LOCKED:
    'Bridge is already paired with another extension. Unpair the original browser or run `npx -y @judexlabs/browser-extension-mcp --reset-pairing`, then retry pairing.',
  PROTOCOL_MISMATCH:
    'Protocol version mismatch between @judexlabs/browser-extension-mcp and the Chrome extension. Rebuild and reload both to matching versions.',
  ORIGIN_NOT_ALLOWED:
    'This origin is not authorized. Localhost dev origins are auto-allowed; for other sites, turn on "Allow Agent on this site" in the Judex Popup/Side Panel or add the exact origin in Options #mcp.',
  RESTRICTED_PAGE:
    'Browser-internal or restricted pages (such as chrome:// or the Chrome Web Store) cannot be inspected. Switch to an http:// or https:// tab.',
  NO_AUTHORIZED_TAB:
    'No authorized inspectable tab is open. Open a localhost dev page or allow the current site from the Judex Popup/Side Panel/Options #mcp.',
  AMBIGUOUS_TARGET_TAB:
    'Multiple authorized tabs are open and the active tab is not authorized. Retry with an explicit tabId from the candidate list below.',
  TAB_NOT_FOUND:
    'The requested tabId does not exist or was closed. Call judex_list_tabs to inspect currently authorized tabs.',
  TAB_NOT_ACTIVE:
    'Capturing the viewport requires the target tab to be active in its Chrome window (Judex never steals focus). Ask the user to activate that tab or target the currently active tab.',
  ELEMENT_NOT_FOUND:
    'No visible non-overlay element matched the selector. Verify the selector or run judex_get_dossier / judex_run_inquest first.',
  NO_PINNED_PROBE:
    'No live pinned Probe element is currently attached on this tab (it may be unpinned or detached by HMR). Pass an explicit selector or ask the user to pin an element with Probe.',
  INJECTION_FAILED: 'Failed to inject the Judex content script. Reload the tab and retry.',
  EXECUTION_FAILED: 'Verify the tool arguments and current page state, then retry.',
  TIMEOUT:
    'The extension did not respond before the timeout expired. Confirm Chrome is responsive and the tab is not paused in DevTools.',
};

const UPGRADE_EXTENSION_HINT =
  'Your connected Judex Chrome extension appears to be an older version (for example 0.1.0) that does not support this method or rule group. Upgrade and reload the Judex Chrome extension to match @judexlabs/browser-extension-mcp.';

function resolveErrorHint(error: McpRpcError) {
  if (/unknown mcp method|invalid rulegroups parameter/i.test(error.message)) {
    return UPGRADE_EXTENSION_HINT;
  }

  return ERROR_HINTS[error.code];
}

export function formatTabsMarkdown(tabs: readonly McpTabSummary[]) {
  if (tabs.length === 0) {
    return '## Authorized Tabs (0)\n- None. Open a `localhost` dev page or enable "Allow Agent on this site" in the Judex Popup/Side Panel.';
  }

  const lines = [`## Authorized Tabs (${tabs.length})`];

  for (const tab of tabs) {
    const activeLabel = tab.active ? 'active' : 'background';

    lines.push(
      `- **Tab \`${tab.tabId}\`** (window \`${tab.windowId}\`, ${activeLabel}, \`${tab.source}\`): ${tab.title || '(untitled)'} — ${tab.url}`,
    );
  }

  return lines.join('\n');
}

export function formatPageStateMarkdown(state: PageJudgeState, resolvedTab: McpResolvedTab) {
  const verdictLine =
    state.verdict === null
      ? 'none'
      : `veto: ${state.verdict.summary.vetoCount}, warn: ${state.verdict.summary.warnCount}, total: ${state.verdict.summary.total}`;

  const themeLine = state.themePreview.active
    ? `active (${state.themePreview.activePatch?.name ?? 'unknown'}, comparingOriginal: ${String(state.themePreview.comparingOriginal)})`
    : 'idle';

  const designSpecLine =
    state.designSpecSummary !== undefined && state.designSpecSummary !== null
      ? `${state.designSpecSummary.name} (\`${state.designSpecSummary.source}\`${state.designSpecSummary.path !== undefined ? `, path \`${state.designSpecSummary.path}\`` : ''}, ${state.designSpecSummary.tokenCount} token(s), ${state.designSpecSummary.forbiddenCount} forbidden)`
      : 'none';

  const reviewNotesLine =
    state.reviewNotesSummary !== undefined
      ? `${state.reviewNotesSummary.openCount} open, ${state.reviewNotesSummary.resolvedCount} resolved (total: ${state.reviewNotesSummary.total})`
      : 'none';

  const lines = [
    formatTabHeader(resolvedTab),
    '',
    '## Page State',
    `- **Overlay Active:** ${String(state.overlayActive)}`,
    `- **Probe:** active=${String(state.probe.active)}, pinned=${String(state.probe.pinned !== null)}`,
    `- **Verdict:** ${verdictLine}`,
    `- **Dossier:** ${state.dossier !== null ? 'ready' : 'none'}`,
    `- **Design Spec:** ${designSpecLine}`,
    `- **Review Notes:** ${reviewNotesLine}`,
    `- **Theme Preview:** ${themeLine}`,
    `- **AI Critique Status:** \`${state.aiStatus.state}\``,
  ];

  if (state.aiCritique !== null) {
    lines.push('', formatAiCritiqueForAgent(state.aiCritique));
  }

  return lines.join('\n');
}

export function formatInquestOrDossierMarkdown(input: {
  resolvedTab: McpResolvedTab;
  verdict?: Verdict | null;
  dossier?: PageDossier | null;
}) {
  const sections = [formatTabHeader(input.resolvedTab)];

  if (input.dossier !== undefined && input.dossier !== null) {
    sections.push(formatDossierForAgent(input.dossier, input.verdict));

    return sections.join('\n\n');
  }

  if (input.verdict !== undefined && input.verdict !== null) {
    const { summary, findings } = input.verdict;

    const lines = [
      '## Deterministic Audit',
      `- **Counts:** veto: ${summary.vetoCount}, warn: ${summary.warnCount}, total: ${summary.total}`,
    ];

    if (input.verdict.diff !== undefined) {
      lines.push(...formatVerdictDiffLines(input.verdict.diff));
    }

    for (const finding of findings) {
      const fingerprintPart =
        finding.fingerprint !== undefined && finding.fingerprint.length > 0
          ? ` \`#${finding.fingerprint.slice(0, 8)}\``
          : '';

      const fix = finding.fixHint !== undefined ? ` — Fix: ${finding.fixHint}` : '';

      lines.push(
        `- **[${finding.severity.toUpperCase()}] \`${finding.ruleId}\`**${fingerprintPart} (\`${finding.selector}\`): ${finding.message}${fix}`,
      );

      if (finding.sourceHint !== undefined) {
        lines.push(`  - Source: ${formatSourceHintCompact(finding.sourceHint)}`);
      }
    }

    sections.push(lines.join('\n'));

    return sections.join('\n\n');
  }

  sections.push('No dossier or verdict data is available for this tab.');

  return sections.join('\n\n');
}

export function formatProbeMarkdown(result: ElementProbeRpcResult, resolvedTab: McpResolvedTab) {
  const sections = [
    `${formatTabHeader(resolvedTab)}\n> Highlighted: ${String(result.highlighted)}`,
    formatProbeForAgent(result.probe, { url: resolvedTab.url }),
  ];

  if (result.distance !== undefined && result.distance !== null) {
    const { distance } = result;

    const lines = [
      '### Distance',
      `- **Relation:** \`${distance.relation}\` (\`${distance.fromSelector}\` → \`${distance.toSelector}\`)`,
    ];

    for (const guide of distance.guides) {
      lines.push(
        `- **${guide.axis.toUpperCase()} (${guide.kind}):** ${guide.label} (${Math.round(guide.distancePx * 100) / 100}px)`,
      );
    }

    sections.push(lines.join('\n'));
  }

  return sections.join('\n\n');
}

export function formatThemePreviewMarkdown(
  result: ThemePreviewRpcResult,
  resolvedTab: McpResolvedTab,
) {
  const { state, css } = result;
  const patch = state.activePatch;

  const lines = [
    formatTabHeader(resolvedTab),
    '',
    '## Theme Preview',
    `- **Active:** ${String(state.active)}`,
    `- **Comparing Original:** ${String(state.comparingOriginal)}`,
  ];

  if (patch !== null) {
    lines.push(
      `- **Patch:** ${patch.name} (\`${patch.id}\`, \`${patch.targetMode}\`, \`${patch.source}\`)`,
      `- **Rationale:** ${patch.rationale}`,
      `- **WCAG Adjusted:** ${String(patch.wcagAdjusted === true)}`,
    );

    if (patch.wcagNotes !== undefined && patch.wcagNotes.length > 0) {
      lines.push(`- **WCAG Notes:** ${patch.wcagNotes.join('; ')}`);
    }
  }

  if (state.trackSummary !== undefined) {
    lines.push(
      `- **Tracked Elements:** ${state.trackSummary.matchedRootTokens} root token(s), ${state.trackSummary.mappedFallbackElements} fallback element(s)`,
    );
  }

  if (css !== null && css.length > 0) {
    lines.push('', '```css', css.trimEnd(), '```');
  }

  return lines.join('\n');
}

export function formatRpcError(error: McpRpcError) {
  const lines = [`[${error.code}] ${error.message}`, `Guidance: ${resolveErrorHint(error)}`];

  if (error.code === 'AMBIGUOUS_TARGET_TAB' && Array.isArray(error.details?.candidates)) {
    lines.push('Candidates:');

    for (const candidate of error.details.candidates) {
      if (typeof candidate === 'object' && candidate !== null) {
        const entry = candidate as Record<string, unknown>;
        const tabId = typeof entry.tabId === 'number' ? String(entry.tabId) : '?';

        const title =
          typeof entry.title === 'string' && entry.title.length > 0 ? entry.title : '(untitled)';

        const url = typeof entry.url === 'string' ? entry.url : '';

        lines.push(`- tabId ${tabId}: ${title} — ${url}`);
      }
    }
  }

  return lines.join('\n');
}
