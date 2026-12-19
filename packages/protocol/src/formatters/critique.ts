import type { AiCritiqueResult, CritiqueItem, DimensionCritiqueSection } from '../ai-critique.ts';
import type { PageDossier } from '../dossier.ts';
import type { ThemePatch } from '../theme-patch.ts';
import type { Verdict } from '../verdict.ts';
import { formatDossierForAgent } from './dossier.ts';
import { serializeThemePatchCss } from './theme-css.ts';

export interface FormatAiCritiqueForAgentOptions {
  formatThemeCss?: (patch: ThemePatch) => string;
}

function formatScenarioSection(critique: AiCritiqueResult) {
  const { scenario } = critique;

  return [
    '## AI Critique',
    `- **Provider:** \`${critique.provider}\` / \`${critique.model}\``,
    `- **Locale:** \`${critique.locale}\``,
    `- **Screenshot:** ${critique.usedScreenshot ? 'included' : 'omitted'}`,
    `- **Duration:** ${critique.durationMs}ms`,
    '',
    '### Scenario',
    `- **Page Type:** ${scenario.pageType}`,
    `- **Inferred Audience:** ${scenario.inferredAudience}`,
    `- **Visual Tone:** ${scenario.visualTone}`,
  ].join('\n');
}

function formatCritiqueItem(item: CritiqueItem) {
  const patternNote = item.pattern !== undefined ? `, pattern \`${item.pattern}\`` : '';

  const lines = [
    `- **[${item.impact.toUpperCase()}] ${item.title}** (\`${item.dimension}\`${patternNote})`,
    `  - **Rationale:** ${item.rationale}`,
    `  - **Suggestion:** ${item.suggestion}`,
  ];

  if (item.anchorSelector !== undefined && item.anchorSelector.length > 0) {
    const verificationLabel = item.anchorValid === true ? 'verified' : 'unverified';

    lines.push(`  - **Anchor:** \`${item.anchorSelector}\` (${verificationLabel})`);
  }

  if (item.evidenceRefs !== undefined && item.evidenceRefs.length > 0) {
    lines.push(`  - **Evidence:** ${item.evidenceRefs.map((ref) => `\`${ref}\``).join(', ')}`);
  }

  return lines.join('\n');
}

function formatDimensionSection(title: string, section: DimensionCritiqueSection) {
  const lines = [
    `### ${title}`,
    `- **Assessment:** \`${section.assessment}\``,
    `- **Summary:** ${section.summary}`,
  ];

  if (section.items.length === 0) {
    lines.push('- **Items:** None');

    return lines.join('\n');
  }

  for (const item of section.items) {
    lines.push(formatCritiqueItem(item));
  }

  return lines.join('\n');
}

function formatRecommendedThemesSection(
  themes: readonly ThemePatch[],
  formatThemeCss: (patch: ThemePatch) => string,
) {
  if (themes.length === 0) {
    return null;
  }

  const lines = [`### Recommended Themes (${themes.length})`];

  for (const theme of themes) {
    lines.push(
      `#### ${theme.name} (\`${theme.id}\`, \`${theme.targetMode}\`, \`${theme.source}\`)`,
      `- **Rationale:** ${theme.rationale}`,
    );

    if (theme.wcagNotes !== undefined && theme.wcagNotes.length > 0) {
      lines.push(`- **WCAG Guard:** ${theme.wcagNotes.join('; ')}`);
    } else if (theme.wcagAdjusted === true) {
      lines.push('- **WCAG Guard:** adjusted');
    }

    lines.push('```css', formatThemeCss(theme).trimEnd(), '```');
  }

  return lines.join('\n');
}

/**
 * Formats an AI critique into compact Markdown for coding agents.
 * Uses pure `serializeThemePatchCss` by default; callers that require WCAG
 * normalization pass `options.formatThemeCss`.
 */
export function formatAiCritiqueForAgent(
  critique: AiCritiqueResult,
  dossier?: PageDossier | null,
  verdict?: Verdict | null,
  options?: FormatAiCritiqueForAgentOptions,
) {
  const formatThemeCss = options?.formatThemeCss ?? serializeThemePatchCss;

  const sections = [
    formatScenarioSection(critique),
    formatDimensionSection('Color', critique.color),
    formatDimensionSection('Layout', critique.layout),
    formatDimensionSection('Interaction', critique.interaction),
  ];

  const themesSection = formatRecommendedThemesSection(
    critique.color.recommendedThemes,
    formatThemeCss,
  );

  if (themesSection !== null) {
    sections.push(themesSection);
  }

  if (dossier !== undefined && dossier !== null) {
    sections.push(formatDossierForAgent(dossier, verdict));
  }

  return sections.join('\n\n');
}
