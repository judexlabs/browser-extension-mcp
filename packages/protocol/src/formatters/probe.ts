import type { ComponentSourceHint } from '../component-source.ts';
import type { BoxEdges, ElementProbe } from '../probe.ts';
import { getRuleCatalogEntry, type RuleStandardRef } from '../rules.ts';
import type { Finding } from '../verdict.ts';

function formatSourceHintLine(hint: ComponentSourceHint) {
  if (hint.filePath === undefined || hint.filePath.length === 0) {
    return `${hint.componentName} (${hint.framework}, ${hint.sourceConfidence})`;
  }

  const linePart = hint.line !== undefined ? `:${hint.line}` : '';
  const columnPart = hint.line !== undefined && hint.column !== undefined ? `:${hint.column}` : '';

  return `${hint.componentName} · \`${hint.filePath}${linePart}${columnPart}\` (${hint.framework}, ${hint.sourceConfidence})`;
}

export interface FormatProbeForAgentOptions {
  url?: string;
}

function roundTwoDecimals(value: number) {
  const rounded = Math.round(value * 100) / 100;

  return Object.is(rounded, -0) ? 0 : rounded;
}

function formatBoxEdgesCompact(edges: BoxEdges) {
  return `${roundTwoDecimals(edges.top)} ${roundTwoDecimals(edges.right)} ${roundTwoDecimals(edges.bottom)} ${roundTwoDecimals(edges.left)}px`;
}

function formatIdentityLine(probe: ElementProbe) {
  const parts = [`tag \`<${probe.identity.tag}>\``];

  if (probe.identity.id !== null) {
    parts.push(`id \`#${probe.identity.id}\``);
  }

  if (probe.identity.classes.length > 0) {
    parts.push(`classes \`${probe.identity.classes.map((cls) => `.${cls}`).join(' ')}\``);
  }

  if (probe.identity.role !== null) {
    parts.push(`role \`${probe.identity.role}\``);
  }

  if (probe.identity.accessibleName !== null) {
    parts.push(`name "${probe.identity.accessibleName}"`);
  }

  if (probe.identity.textPreview !== null) {
    parts.push(`text "${probe.identity.textPreview}"`);
  }

  return parts.join(' | ');
}

function formatHeaderSection(probe: ElementProbe, options?: FormatProbeForAgentOptions) {
  const lines = [`## Element Probe: \`<${probe.identity.tag}>\` (\`${probe.identity.selector}\`)`];

  if (options?.url !== undefined && options.url.trim().length > 0) {
    lines.push(`- **URL:** ${options.url.trim()}`);
  }

  lines.push(`- **Selector:** \`${probe.identity.selector}\``);

  lines.push(`- **Identity:** ${formatIdentityLine(probe)}`);

  if (probe.ancestors !== undefined && probe.ancestors.length > 0) {
    const chain = [...probe.ancestors.map((node) => node.label), probe.identity.selector].join(
      ' > ',
    );

    lines.push(`- **Ancestors:** \`${chain}\``);
  }

  if (probe.sourceHint !== undefined) {
    lines.push(`- **Source:** ${formatSourceHintLine(probe.sourceHint)}`);

    if (probe.sourceHint.componentChain.length > 1) {
      lines.push(`- **Component Chain:** \`${probe.sourceHint.componentChain.join(' → ')}\``);
    }
  }

  return lines.join('\n');
}

function formatBoxSection(probe: ElementProbe) {
  const { boxModel } = probe;

  return [
    '### Box Model',
    `- **Rect:** ${roundTwoDecimals(boxModel.rect.width)}×${roundTwoDecimals(boxModel.rect.height)}px at (${roundTwoDecimals(boxModel.rect.left)}, ${roundTwoDecimals(boxModel.rect.top)}) (\`box-sizing: ${boxModel.boxSizing}\`)`,
    `- **Margin:** ${formatBoxEdgesCompact(boxModel.margin)} | **Border:** ${formatBoxEdgesCompact(boxModel.border)} | **Padding:** ${formatBoxEdgesCompact(boxModel.padding)}`,
    `- **Scroll / Client:** ${boxModel.scrollWidth}×${boxModel.scrollHeight}px / ${boxModel.clientWidth}×${boxModel.clientHeight}px`,
  ].join('\n');
}

function formatLayoutSection(probe: ElementProbe) {
  const { layout } = probe;

  const lines = [
    '### Layout',
    `- **Display / Position:** \`display: ${layout.display}\`, \`position: ${layout.position}\`, \`z-index: ${layout.zIndex}\`, \`overflow: ${layout.overflowX} / ${layout.overflowY}\``,
    `- **Stacking Context:** ${layout.createsStackingContext ? `yes (${layout.stackingReason ?? 'triggered'})` : 'no'}`,
  ];

  if (layout.flex !== undefined) {
    lines.push(
      `- **Flex Container:** \`direction: ${layout.flex.direction}\`, \`wrap: ${layout.flex.wrap}\`, \`justify: ${layout.flex.justifyContent}\`, \`align: ${layout.flex.alignItems}\`, \`gap: ${layout.flex.gap}\``,
    );
  }

  if (layout.flexItem !== undefined) {
    lines.push(
      `- **Flex Item:** \`flex-grow: ${layout.flexItem.flexGrow}\`, \`flex-shrink: ${layout.flexItem.flexShrink}\`, \`flex-basis: ${layout.flexItem.flexBasis}\`, \`align-self: ${layout.flexItem.alignSelf}\``,
    );
  }

  if (layout.grid !== undefined) {
    lines.push(
      `- **Grid Container:** \`columns: ${layout.grid.templateColumns}\`, \`rows: ${layout.grid.templateRows}\`, \`auto-flow: ${layout.grid.autoFlow}\`, \`gap: ${layout.grid.gap}\``,
    );
  }

  if (layout.gridItem !== undefined) {
    lines.push(
      `- **Grid Item:** \`column: ${layout.gridItem.column}\`, \`row: ${layout.gridItem.row}\`, \`justify-self: ${layout.gridItem.justifySelf}\`, \`align-self: ${layout.gridItem.alignSelf}\``,
    );
  }

  return lines.join('\n');
}

function formatTypographyAndSurfaceSection(probe: ElementProbe) {
  const { typography, surface } = probe;
  const { contrast } = typography;

  const contrastLine =
    contrast === null
      ? 'N/A (no visible text)'
      : `${contrast.uncertainBackground ? '~' : ''}${roundTwoDecimals(contrast.ratio)}:1 on \`${contrast.effectiveBackground.hex}\` (\`${contrast.effectiveBackground.oklch}\`) — AA: ${contrast.aaPass ? 'PASS' : 'FAIL'}, AAA: ${contrast.aaaPass ? 'PASS' : 'FAIL'} (${contrast.isLargeText ? 'large' : 'normal'} text${contrast.uncertainBackground ? ', uncertain background' : ''})`;

  return [
    '### Typography & Surface',
    `- **Font:** active \`${typography.activeFont ?? 'none'}\` | stack \`${typography.fontFamily}\``,
    `- **Type Scale:** \`${typography.fontSize}\` (${typography.fontSizePx}px), weight \`${typography.fontWeight}\`, line-height \`${typography.lineHeight}\`, letter-spacing \`${typography.letterSpacing}\`, align \`${typography.textAlign}\``,
    `- **Text Color:** \`${typography.color.hex}\` (\`${typography.color.oklch}\`)`,
    `- **Background:** \`${surface.backgroundColor.hex}\` (\`${surface.backgroundColor.oklch}\`)${surface.backgroundImage !== 'none' ? `, image \`${surface.backgroundImage}\`` : ''}`,
    `- **Surface:** opacity \`${surface.opacity}\`, radius \`${surface.borderRadius}\`, border \`${surface.border}\`, shadow \`${surface.boxShadow}\`, cursor \`${surface.cursor}\``,
    `- **Contrast:** ${contrastLine}`,
  ].join('\n');
}

function formatStandardRef(ref: RuleStandardRef) {
  const label =
    ref.code !== undefined && ref.code.length > 0
      ? `${ref.source} ${ref.code}: ${ref.title}`
      : `${ref.source}: ${ref.title}`;

  return `[${label}](${ref.url})`;
}

function formatDiagnosticLines(finding: Finding) {
  const lines = [
    `- **[${finding.severity.toUpperCase()}] \`${finding.ruleId}\`**: ${finding.message}`,
  ];

  const evidenceEntries = Object.entries(finding.evidence);

  if (evidenceEntries.length > 0) {
    const formatted = evidenceEntries
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
      .join(', ');

    lines.push(`  - Evidence: \`${formatted}\``);
  }

  if (finding.fixHint !== undefined && finding.fixHint.length > 0) {
    lines.push(`  - Fix: ${finding.fixHint}`);
  }

  if (finding.sourceHint !== undefined) {
    lines.push(`  - Source: ${formatSourceHintLine(finding.sourceHint)}`);
  }

  const catalogEntry = getRuleCatalogEntry(finding.ruleId);

  if (catalogEntry !== undefined && catalogEntry.standards.length > 0) {
    const standardsText = catalogEntry.standards.map(formatStandardRef).join(', ');

    lines.push(`  - Standards: ${standardsText}`);
  }

  return lines;
}

function formatDiagnosticsSection(probe: ElementProbe) {
  const header = `### Diagnostics (${probe.diagnostics.length})`;

  if (probe.diagnostics.length === 0) {
    return `${header}\n- None`;
  }

  const lines = [header];

  for (const finding of probe.diagnostics) {
    lines.push(...formatDiagnosticLines(finding));
  }

  return lines.join('\n');
}

export function formatProbeForAgent(probe: ElementProbe, options?: FormatProbeForAgentOptions) {
  const sections = [
    formatHeaderSection(probe, options),
    formatBoxSection(probe),
    formatLayoutSection(probe),
    formatTypographyAndSurfaceSection(probe),
  ];

  if (probe.techStack !== undefined && probe.techStack.length > 0) {
    const techLines = ['### Page Tech Stack'];

    for (const item of probe.techStack) {
      const versionPart = item.version !== undefined ? ` ${item.version}` : '';

      techLines.push(
        `- ${item.name}${versionPart} (${item.category}; ${item.evidence.join(', ')})`,
      );
    }

    sections.push(techLines.join('\n'));
  }

  if (probe.authored !== undefined) {
    const authoredLines = ['### Authored Styles'];

    if (probe.authored.customPropertiesUsed.length > 0) {
      authoredLines.push(
        `- **CSS Variables:** ${probe.authored.customPropertiesUsed.map((name) => `\`var(${name})\``).join(', ')}`,
      );
    }

    const utilityClasses: string[] = [];
    const seenUtility = new Set<string>();

    for (const rule of probe.authored.rules) {
      if (rule.kind === 'utility' && rule.utilityClass !== undefined) {
        if (!seenUtility.has(rule.utilityClass)) {
          seenUtility.add(rule.utilityClass);

          utilityClasses.push(rule.utilityClass);
        }
      }
    }

    if (utilityClasses.length > 0) {
      authoredLines.push(`- **Utility Classes:** \`${utilityClasses.join(' ')}\``);
    }

    authoredLines.push(
      `- **Matched Rules:** ${probe.authored.rules.length}${probe.authored.skippedCrossOriginSheets > 0 ? ` (${probe.authored.skippedCrossOriginSheets} cross-origin stylesheet(s) skipped)` : ''}`,
    );

    sections.push(authoredLines.join('\n'));
  }

  sections.push(formatDiagnosticsSection(probe));

  return sections.join('\n\n');
}
