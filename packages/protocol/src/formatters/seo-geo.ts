import type { ComponentSourceHint } from '../component-source.ts';
import type {
  SeoGeoAiAdvice,
  SeoGeoCheckResult,
  SeoGeoDiff,
  SeoGeoPriority,
  SeoGeoReport,
} from '../seo-geo/index.ts';

const PRIORITY_ORDER: readonly SeoGeoPriority[] = ['P0', 'P1', 'P2'];

function longestBacktickRun(value: string) {
  let maxRun = 0;
  let currentRun = 0;

  for (const char of value) {
    if (char === '`') {
      currentRun += 1;

      if (currentRun > maxRun) {
        maxRun = currentRun;
      }
    } else {
      currentRun = 0;
    }
  }

  return maxRun;
}

function normalizeInlineText(value: string) {
  return value.replace(/\r\n|\r|\n/g, ' ');
}

function escapeTableCell(value: string) {
  return normalizeInlineText(value).replaceAll('|', '\\|');
}

function formatInlineCode(value: string) {
  const normalized = normalizeInlineText(value);
  const delimiter = '`'.repeat(longestBacktickRun(normalized) + 1);

  const needsPadding =
    normalized.startsWith('`') ||
    normalized.endsWith('`') ||
    (normalized.startsWith(' ') && normalized.endsWith(' ') && normalized.trim().length > 0);

  return needsPadding
    ? `${delimiter} ${normalized} ${delimiter}`
    : `${delimiter}${normalized}${delimiter}`;
}

function formatTableCodeCell(value: string) {
  return escapeTableCell(formatInlineCode(value));
}

function formatFencedCodeBlock(content: string, language = '') {
  const trimmed = content.trimEnd();
  const fence = '`'.repeat(Math.max(3, longestBacktickRun(trimmed) + 1));

  return [`${fence}${language}`, trimmed, fence];
}

function formatSourceHint(hint: ComponentSourceHint) {
  if (hint.filePath === undefined || hint.filePath.length === 0) {
    return `${hint.componentName} (${hint.framework}, ${hint.sourceConfidence})`;
  }

  const linePart = hint.line !== undefined ? `:${hint.line}` : '';
  const columnPart = hint.line !== undefined && hint.column !== undefined ? `:${hint.column}` : '';

  return `${hint.componentName} · ${formatInlineCode(`${hint.filePath}${linePart}${columnPart}`)}`;
}

function formatDelta(delta: number | null) {
  if (delta === null) {
    return '';
  }

  if (delta > 0) {
    return ` (+${delta})`;
  }

  return ` (${delta})`;
}

function formatRatioPercent(ratio: number | null) {
  if (ratio === null) {
    return 'n/a';
  }

  return `${Math.round(ratio * 1000) / 10}%`;
}

function formatCheckLine(check: SeoGeoCheckResult) {
  const targetStatusParts = check.targetStatuses
    ? Object.entries(check.targetStatuses)
        .filter(
          (entry): entry is [string, NonNullable<(typeof entry)[1]>] => entry[1] !== undefined,
        )
        .map(([target, status]) => `${target}: ${status}`)
    : [];

  const targetSuffix = targetStatusParts.length > 0 ? ` (${targetStatusParts.join(', ')})` : '';

  const lines = [
    `- **[${check.status.toUpperCase()}] ${formatInlineCode(check.id)}**${targetSuffix} — ${check.summary}`,
  ];

  if (check.skipReason !== undefined && check.skipReason.length > 0) {
    lines.push(`  - Skip Reason: ${check.skipReason}`);
  }

  if (check.fixHint !== undefined && check.fixHint.length > 0) {
    lines.push(`  - Fix: ${check.fixHint}`);
  }

  for (const issue of check.issues) {
    const selectorPart =
      issue.selector !== undefined && issue.selector.length > 0
        ? ` (${formatInlineCode(issue.selector)})`
        : '';

    lines.push(
      `  - [${issue.severity.toUpperCase()}] ${formatInlineCode(issue.code)}${selectorPart}: ${issue.message}`,
    );

    if (issue.sourceHint !== undefined) {
      lines.push(`    - Source: ${formatSourceHint(issue.sourceHint)}`);
    }
  }

  return lines.join('\n');
}

function formatHeaderAndScorecard(report: SeoGeoReport) {
  const { scores, summary, diff } = report;

  const lines = [
    '## SEO / GEO Audit',
    `- **URL:** ${report.url}`,
    `- **Route:** ${formatInlineCode(report.routeKey)}`,
    `- **Title:** ${report.title || '(untitled)'}`,
    `- **Environment:** ${formatInlineCode(report.resolvedEnvironment)} (requested ${formatInlineCode(report.requestedEnvironment)})`,
    `- **Network Probes:** ${report.networkProbesEnabled ? 'enabled' : 'disabled'}`,
    `- **Duration:** ${report.durationMs}ms`,
    '',
    '### Scorecard',
    `- **SEO:** ${scores.seo}/100${formatDelta(diff?.seoScoreDelta ?? null)}`,
    `- **GEO:** ${scores.geo}/100${formatDelta(diff?.geoScoreDelta ?? null)}`,
    `- **Checks:** pass: ${summary.passCount}, warn: ${summary.warnCount}, fail: ${summary.failCount}, info: ${summary.infoCount}, skipped: ${summary.skippedCount}`,
  ];

  if (scores.capsApplied.length > 0) {
    lines.push('- **Hard Caps Applied:**');

    for (const cap of scores.capsApplied) {
      lines.push(
        `  - ${formatInlineCode(cap.target.toUpperCase())} capped at ${cap.maxScore} by ${formatInlineCode(cap.checkId)} (${formatInlineCode(cap.reasonCode)})`,
      );
    }
  }

  if (scores.byDimension.length > 0) {
    lines.push(
      '',
      '| Dimension | SEO | GEO | Pass | Warn | Fail | Info | Skip |',
      '| --- | --- | --- | --- | --- | --- | --- | --- |',
    );

    for (const dim of scores.byDimension) {
      const seoCell = dim.seoScore === null ? 'n/a' : `${dim.seoScore}`;
      const geoCell = dim.geoScore === null ? 'n/a' : `${dim.geoScore}`;

      lines.push(
        `| ${formatTableCodeCell(dim.dimension)} | ${seoCell} | ${geoCell} | ${dim.passCount} | ${dim.warnCount} | ${dim.failCount} | ${dim.infoCount} | ${dim.skippedCount} |`,
      );
    }
  }

  return lines.join('\n');
}

function formatIssuesByPrioritySection(checks: readonly SeoGeoCheckResult[]) {
  const lines = ['### Issues by Priority'];
  let emitted = false;

  for (const priority of PRIORITY_ORDER) {
    const group = checks.filter((check) => check.priority === priority);

    if (group.length === 0) {
      continue;
    }

    emitted = true;

    lines.push(`#### ${priority} (${group.length})`);

    for (const check of group) {
      lines.push(formatCheckLine(check));
    }
  }

  if (!emitted) {
    lines.push('- None');
  }

  return lines.join('\n');
}

function formatSsrParitySection(report: SeoGeoReport) {
  const { ssrParity } = report;

  if (!ssrParity.available) {
    return '### SSR vs Rendered DOM\n- Unavailable (network probes disabled or raw HTML fetch failed)';
  }

  const lines = [
    '### SSR vs Rendered DOM',
    `- **Raw HTTP Status:** ${ssrParity.rawStatus ?? 'n/a'}`,
    `- **Text Units (Raw / DOM):** ${ssrParity.rawTextUnits} / ${ssrParity.domTextUnits} (${formatRatioPercent(ssrParity.retentionRatio)} retained)`,
    `- **H1 Presence:** raw ${ssrParity.rawHasH1 ? 'yes' : 'no'}, DOM ${ssrParity.domHasH1 ? 'yes' : 'no'}, match: ${ssrParity.h1Matches === null ? 'n/a' : ssrParity.h1Matches ? 'yes' : 'no'}`,
    `- **Raw Metadata:** title ${ssrParity.rawHasTitle ? 'yes' : 'no'}, description ${ssrParity.rawHasDescription ? 'yes' : 'no'}, canonical ${ssrParity.rawHasCanonical ? 'yes' : 'no'}`,
    `- **JSON-LD Blocks (Raw / DOM):** ${ssrParity.rawJsonLdCount} / ${ssrParity.domJsonLdCount}`,
  ];

  if (ssrParity.truncatedHtml) {
    lines.push('- **Note:** Raw HTML response was truncated at byte limit.');
  }

  return lines.join('\n');
}

function formatCrawlerMatrixSection(report: SeoGeoReport) {
  const { crawlerMatrix } = report;

  if (crawlerMatrix === null) {
    return '### Crawler Matrix\n- Unavailable (network probes disabled or robots.txt not fetched)';
  }

  const lines = [
    '### Crawler Matrix',
    `- **robots.txt:** ${crawlerMatrix.robotsFound ? 'found' : 'missing'} (${formatInlineCode(crawlerMatrix.robotsUrl)}, status ${crawlerMatrix.robotsStatus ?? 'n/a'})`,
  ];

  if (crawlerMatrix.isSpaHtmlFallback) {
    lines.push('- **Warning:** `/robots.txt` returned an SPA HTML fallback instead of plain text.');
  }

  if (crawlerMatrix.declaredSitemaps.length > 0) {
    lines.push(
      `- **Declared Sitemaps:** ${crawlerMatrix.declaredSitemaps.map((url) => formatInlineCode(url)).join(', ')}`,
    );
  }

  if (crawlerMatrix.bots.length > 0) {
    lines.push(
      '',
      '| Bot | Tier | Allowed | Matched Rule | Group |',
      '| --- | --- | --- | --- | --- |',
    );

    for (const bot of crawlerMatrix.bots) {
      const ruleCell =
        bot.matchedRule !== null ? formatTableCodeCell(bot.matchedRule) : 'default allow';

      const groupCell = bot.matchedGroup !== null ? formatTableCodeCell(bot.matchedGroup) : '—';

      lines.push(
        `| ${formatTableCodeCell(bot.bot)} | ${formatTableCodeCell(bot.tier)} | ${bot.allowed ? 'yes' : 'no'} | ${ruleCell} | ${groupCell} |`,
      );
    }
  }

  return lines.join('\n');
}

function formatDiscoveryAndSchemaSection(report: SeoGeoReport) {
  const lines = ['### Discovery Files'];

  if (report.discoveryFiles.length === 0) {
    lines.push('- None probed');
  } else {
    for (const file of report.discoveryFiles) {
      const itemsPart = file.itemCount !== undefined ? `, ${file.itemCount} item(s)` : '';
      const fallbackPart = file.isSpaHtmlFallback ? ', SPA HTML fallback' : '';
      const truncatedPart = file.truncated ? ', truncated' : '';
      const errorPart = file.error !== undefined ? `, error: ${file.error}` : '';

      lines.push(
        `- **${formatInlineCode(file.kind)}**: ${file.found ? 'found' : 'missing'} (${formatInlineCode(file.url)}, status ${file.status ?? 'n/a'}, ${file.bytesRead}B${itemsPart}${fallbackPart}${truncatedPart}${errorPart})`,
      );
    }
  }

  lines.push('', `### JSON-LD (${report.jsonLdBlocks.length})`);

  if (report.jsonLdBlocks.length === 0) {
    lines.push('- None found');
  } else {
    for (const block of report.jsonLdBlocks) {
      const typesLabel = block.types.length > 0 ? block.types.join(', ') : '(untyped)';

      const flags = [
        block.validJson ? 'valid JSON' : 'invalid JSON',
        block.contextOk ? '@context ok' : '@context missing/invalid',
        block.inRawHtml ? 'SSR' : 'DOM-only',
        block.hasRelativeUrls ? 'relative URLs' : null,
      ]
        .filter((flag): flag is string => flag !== null)
        .join(', ');

      lines.push(
        `- **#${block.index}** ${formatInlineCode(typesLabel)} (${formatInlineCode(block.selector)}) — ${flags}`,
      );

      if (block.missingRequired.length > 0) {
        lines.push(
          `  - Missing required: ${block.missingRequired.map((field) => formatInlineCode(field)).join(', ')}`,
        );
      }

      if (block.error !== undefined && block.error.length > 0) {
        lines.push(`  - Error: ${block.error}`);
      }

      if (block.sourceHint !== undefined) {
        lines.push(`  - Source: ${formatSourceHint(block.sourceHint)}`);
      }
    }
  }

  const c = report.citability;

  lines.push(
    '',
    '### Citability Signals',
    `- **Main Text Units:** ${c.mainTextUnits} (semantic landmark: ${c.hasSemanticLandmark ? 'yes' : 'no'})`,
    `- **Lead Answer Candidate:** ${c.leadAnswerCandidate ? 'yes' : 'no'} (${c.leadAnswerUnits} units)`,
    `- **Structure:** ${c.listCount} list(s), ${c.tableCount} table(s), FAQ: ${c.faqDetected ? 'yes' : 'no'}, ${c.numericFactCount} numeric fact(s), ${c.externalRefCount} external ref(s)`,
    `- **Media & Links:** ${c.imageCount} image(s), ${c.missingAltCount} missing alt, ${c.weakAnchorCount} weak anchor(s)`,
    `- **Authorship:** author ${c.hasAuthor ? 'yes' : 'no'}, published ${c.hasPublishedDate ? 'yes' : 'no'}, modified ${c.hasModifiedDate ? 'yes' : 'no'}, sameAs ${c.hasSameAs ? 'yes' : 'no'}, breadcrumb ${c.hasBreadcrumb ? 'yes' : 'no'}`,
  );

  return lines.join('\n');
}

function formatDiffSection(diff: SeoGeoDiff) {
  const probeNote = diff.networkProbesChanged ? ', network probes changed' : '';

  const lines = [
    '### Diff',
    `- **Environment:** ${formatInlineCode(diff.resolvedEnvironment)}${probeNote}`,
    `- **Score Delta:** SEO ${formatDelta(diff.seoScoreDelta).trim() || 'n/a'}, GEO ${formatDelta(diff.geoScoreDelta).trim() || 'n/a'}`,
    `- **Checks:** compared ${diff.comparedCheckCount}, skipped ${diff.skippedCheckCount}, fixed ${diff.fixed.length}, persisted ${diff.persisted.length}, regressed ${diff.regressed.length}`,
  ];

  const groups: Array<[string, SeoGeoDiff['fixed']]> = [
    ['Fixed', diff.fixed],
    ['Regressed', diff.regressed],
    ['Persisted', diff.persisted],
  ];

  for (const [label, entries] of groups) {
    if (entries.length === 0) {
      continue;
    }

    lines.push(
      `- **${label}:** ${entries.map((entry) => `${formatInlineCode(entry.checkId)} (${entry.previousStatus} → ${entry.currentStatus})`).join(', ')}`,
    );
  }

  return lines.join('\n');
}

export function formatSeoGeoAiAdviceMarkdown(advice: SeoGeoAiAdvice) {
  const lines = [
    '## AI SEO / GEO Advice',
    `- **Provider:** ${formatInlineCode(advice.provider)} / ${formatInlineCode(advice.model)}`,
    `- **Locale:** ${formatInlineCode(advice.locale)}`,
    `- **Duration:** ${advice.durationMs}ms`,
    `- **Citability Assessment:** ${formatInlineCode(advice.citabilityAssessment.level)} — ${advice.citabilityAssessment.summary}`,
  ];

  if (advice.inferredQueries.length > 0) {
    lines.push('', '### Inferred Queries');

    for (const query of advice.inferredQueries) {
      lines.push(`- ${query}`);
    }
  }

  if (advice.recommendations.length > 0) {
    lines.push('', '### Recommendations');

    for (const rec of advice.recommendations) {
      const checksSuffix =
        rec.relatedCheckIds.length > 0
          ? ` (${rec.relatedCheckIds.map((id) => formatInlineCode(id)).join(', ')})`
          : '';

      lines.push(
        `- **[${rec.impact.toUpperCase()} / ${rec.target.toUpperCase()}] ${rec.title}**${checksSuffix}`,
        `  - **Rationale:** ${rec.rationale}`,
        `  - **Suggestion:** ${rec.suggestion}`,
      );

      if (rec.anchorSelector !== undefined && rec.anchorSelector.length > 0) {
        const validity = rec.anchorValid === true ? 'verified' : 'unverified';

        lines.push(`  - **Anchor:** ${formatInlineCode(rec.anchorSelector)} (${validity})`);
      }
    }
  }

  const { drafts } = advice;
  const draftLines: string[] = [];

  if (drafts.titleSuggestion !== undefined) {
    draftLines.push(`- **Title:** ${drafts.titleSuggestion}`);
  }

  if (drafts.descriptionSuggestion !== undefined) {
    draftLines.push(`- **Description:** ${drafts.descriptionSuggestion}`);
  }

  if (drafts.directAnswerLead !== undefined) {
    draftLines.push(`- **Direct Answer Lead:** ${drafts.directAnswerLead}`);
  }

  if (drafts.faqDrafts !== undefined && drafts.faqDrafts.length > 0) {
    draftLines.push('- **FAQ Drafts:**');

    for (const faq of drafts.faqDrafts) {
      draftLines.push(`  - **Q:** ${faq.question}`, `    **A:** ${faq.answer}`);
    }
  }

  if (drafts.jsonLdSuggestion !== undefined) {
    const jsonStatus =
      drafts.jsonLdValid === false
        ? ' (invalid JSON — fix before copying)'
        : drafts.jsonLdValid === true
          ? ' (valid JSON)'
          : '';

    draftLines.push(
      `- **JSON-LD Draft${jsonStatus}:**`,
      ...formatFencedCodeBlock(drafts.jsonLdSuggestion, 'json'),
    );
  }

  if (draftLines.length > 0) {
    lines.push('', '### Rewrite Drafts', ...draftLines);
  }

  return lines.join('\n');
}

export function formatSeoGeoReportMarkdown(report: SeoGeoReport, aiAdvice?: SeoGeoAiAdvice | null) {
  const sections = [
    formatHeaderAndScorecard(report),
    formatIssuesByPrioritySection(report.checks),
    formatSsrParitySection(report),
    formatCrawlerMatrixSection(report),
    formatDiscoveryAndSchemaSection(report),
  ];

  if (report.diff !== undefined) {
    sections.push(formatDiffSection(report.diff));
  }

  if (aiAdvice !== undefined && aiAdvice !== null) {
    sections.push(formatSeoGeoAiAdviceMarkdown(aiAdvice));
  }

  return sections.join('\n\n');
}
