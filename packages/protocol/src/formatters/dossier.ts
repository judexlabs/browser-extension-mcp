import type { PageDossier } from '../dossier.ts';
import type { Verdict } from '../verdict.ts';

function formatPercent(ratio: number) {
  return `${Math.round(ratio * 1000) / 10}%`;
}

function formatMetaSection(dossier: PageDossier) {
  const { meta, palette } = dossier;

  const lines = [
    '## Page Dossier',
    `- **URL:** ${meta.url}`,
    `- **Title:** ${meta.title || '(untitled)'}${meta.lang.length > 0 ? ` (\`${meta.lang}\`)` : ''}`,
    `- **Viewport:** ${meta.viewport.width}×${meta.viewport.height}px (doc height ${meta.documentHeight}px, DPR ${meta.viewport.devicePixelRatio})`,
    `- **Mode:** \`${palette.mode}\``,
  ];

  if (meta.techStack !== undefined && meta.techStack.length > 0) {
    const summary = meta.techStack
      .map((item) => (item.version !== undefined ? `${item.name} ${item.version}` : item.name))
      .join(', ');

    lines.push(`- **Tech Stack:** ${summary}`);
  }

  return lines.join('\n');
}

function formatContentSection(dossier: PageDossier) {
  const { contentCues } = dossier;
  const lines = ['### Content Cues'];

  if (contentCues.h1Text !== undefined) {
    lines.push(`- **H1:** ${contentCues.h1Text}`);
  }

  if (contentCues.navItems.length > 0) {
    lines.push(`- **Nav:** ${contentCues.navItems.join(' | ')}`);
  }

  if (contentCues.primaryHeadings.length > 0) {
    lines.push(`- **Headings:** ${contentCues.primaryHeadings.join(' | ')}`);
  }

  if (contentCues.textExcerpt.length > 0) {
    lines.push(`- **Excerpt:** ${contentCues.textExcerpt}`);
  }

  return lines.join('\n');
}

function formatPaletteSection(dossier: PageDossier) {
  const { palette } = dossier;

  const lines = [
    '### Palette',
    `- **Summary:** mode \`${palette.mode}\`, ${palette.distinctNeutralCount} neutral(s), ${palette.distinctAccentCount} accent hue(s)`,
  ];

  if (palette.roles.length > 0) {
    lines.push('- **Roles:**');

    for (const role of palette.roles) {
      lines.push(
        `  - \`${role.role}\`: \`${role.hex}\` (\`${role.oklch}\`, area ${formatPercent(role.areaRatio)})`,
      );
    }
  }

  if (palette.rootColorTokens.length > 0) {
    lines.push('- **`:root` Tokens:**');

    for (const token of palette.rootColorTokens) {
      const roleNote = token.inferredRole !== undefined ? ` → \`${token.inferredRole}\`` : '';

      lines.push(`  - \`${token.name}\`: \`${token.resolvedHex}\`${roleNote}`);
    }
  }

  return lines.join('\n');
}

function formatTypographySection(dossier: PageDossier) {
  const { typography } = dossier;

  const lines = [
    '### Typography',
    `- **Body:** \`${typography.bodyFont ?? 'unknown'}\` (${typography.bodySizePx}px)`,
    `- **Heading:** \`${typography.headingFont ?? 'unknown'}\``,
  ];

  if (typography.levels.length > 0) {
    lines.push('- **Levels:**');

    for (const level of typography.levels) {
      const lh = level.lineHeightPx !== null ? ` / ${level.lineHeightPx}px` : '';

      lines.push(
        `  - \`<${level.tag}>\`: ${level.sizePx}px${lh}, weight ${level.weight} (×${level.count})`,
      );
    }
  }

  return lines.join('\n');
}

function formatRegionsSection(dossier: PageDossier) {
  const lines = [`### Regions (${dossier.regions.length})`];

  if (dossier.regions.length === 0) {
    lines.push('- None');

    return lines.join('\n');
  }

  for (const region of dossier.regions) {
    const heading = region.headingText !== undefined ? `, heading "${region.headingText}"` : '';

    lines.push(
      `- \`${region.refId}\` \`${region.landmark}\` (\`${region.selector}\`): weight ${region.visualWeight}, area ${formatPercent(region.areaRatio)}, ${region.interactiveCount} interactive${heading}`,
    );
  }

  return lines.join('\n');
}

function formatPatternsSection(dossier: PageDossier) {
  const { interactionPatterns: p } = dossier;

  const lines = [
    '### Interaction Patterns',
    `- **Dialogs:** ${p.dialogCount} total (${p.openDialogCount} open)`,
  ];

  if (p.forms.length > 0) {
    lines.push(`- **Forms (${p.forms.length}):**`);

    for (const form of p.forms) {
      const submit = form.submitLabel !== undefined ? `, submit "${form.submitLabel}"` : '';
      const surrounding = form.hasSurroundingListOrTable ? ', adjacent list/table' : '';
      const types = form.fieldTypes.length > 0 ? ` [${form.fieldTypes.join(', ')}]` : '';

      lines.push(
        `  - \`${form.refId}\` (\`${form.selector}\`): \`${form.placement}\`, intent \`${form.inferredIntent}\`, ${form.fieldCount} field(s)${types}${submit}${surrounding}`,
      );
    }
  }

  if (p.tables.length > 0) {
    lines.push(`- **Tables (${p.tables.length}):**`);

    for (const table of p.tables) {
      const headers = table.headerLabels.length > 0 ? ` [${table.headerLabels.join(', ')}]` : '';

      const flags = [
        table.hasActionColumn ? 'actions' : null,
        table.hasSortOrFilterCue ? 'sort/filter' : null,
        table.hasRichMediaCell ? 'rich-media' : null,
      ]
        .filter((flag): flag is string => flag !== null)
        .join(', ');

      lines.push(
        `  - \`${table.refId}\` (\`${table.selector}\`): ${table.columnCount}×${table.rowCount}${headers}, avg ${table.avgCellChars} chars${flags.length > 0 ? ` (${flags})` : ''}`,
      );
    }
  }

  if (p.lists.length > 0) {
    lines.push(`- **Lists (${p.lists.length}):**`);

    for (const list of p.lists) {
      const flags = [list.hasMedia ? 'media' : null, list.hasNumericColumns ? 'numeric' : null]
        .filter((flag): flag is string => flag !== null)
        .join(', ');

      lines.push(
        `  - \`${list.refId}\` (\`${list.selector}\`): \`${list.layout}\`, ${list.itemCount} items, avg ${list.avgFieldsPerItem} fields${flags.length > 0 ? ` (${flags})` : ''}`,
      );
    }
  }

  if (p.primaryCtas.length > 0) {
    lines.push(`- **Primary CTAs (${p.primaryCtas.length}):**`);

    for (const cta of p.primaryCtas) {
      const region = cta.regionRefId !== undefined ? ` in \`${cta.regionRefId}\`` : '';

      lines.push(
        `  - \`${cta.refId}\` (\`${cta.selector}\`): "${cta.label}" — \`${cta.visualStyle}\`, ${cta.aboveFold ? 'above-fold' : 'below-fold'}${region}`,
      );
    }
  }

  return lines.join('\n');
}

function formatDeterministicSection(dossier: PageDossier, verdict?: Verdict | null) {
  if (verdict !== undefined && verdict !== null) {
    const lines = [
      '### Deterministic Audit',
      `- **Counts:** veto: ${verdict.summary.vetoCount}, warn: ${verdict.summary.warnCount}, total: ${verdict.summary.total}`,
    ];

    for (const finding of verdict.findings) {
      lines.push(
        `- **[${finding.severity.toUpperCase()}] \`${finding.ruleId}\`** (\`${finding.selector}\`): ${finding.message}`,
      );
    }

    return lines.join('\n');
  }

  if (dossier.deterministicSummary !== undefined) {
    const summary = dossier.deterministicSummary;

    const lines = [
      '### Deterministic Audit',
      `- **Counts:** veto: ${summary.vetoCount}, warn: ${summary.warnCount}`,
    ];

    const entries = Object.entries(summary.countsByRule);

    if (entries.length > 0) {
      lines.push(
        `- **By Rule:** ${entries.map(([ruleId, count]) => `\`${ruleId}\`: ${count}`).join(', ')}`,
      );
    }

    return lines.join('\n');
  }

  return null;
}

export function formatDossierForAgent(dossier: PageDossier, verdict?: Verdict | null) {
  const sections = [
    formatMetaSection(dossier),
    formatContentSection(dossier),
    formatPaletteSection(dossier),
    formatTypographySection(dossier),
    formatRegionsSection(dossier),
    formatPatternsSection(dossier),
  ];

  const deterministicSection = formatDeterministicSection(dossier, verdict);

  if (deterministicSection !== null) {
    sections.push(deterministicSection);
  }

  return sections.join('\n\n');
}
