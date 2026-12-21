import type { DesignSpec, DesignSpecSummary } from '../design-spec.ts';

function formatColorList(label: string, colors: string[] | undefined) {
  if (colors === undefined || colors.length === 0) {
    return null;
  }

  return `- **${label}:** ${colors.map((color) => `\`${color}\``).join(', ')}`;
}

function formatColorsSection(colors: NonNullable<DesignSpec['colors']>) {
  const lines = ['### Colors'];

  const allowedLine = formatColorList('Allowed', colors.allowed);
  const lightLine = formatColorList('Light', colors.light);
  const darkLine = formatColorList('Dark', colors.dark);

  if (allowedLine !== null) {
    lines.push(allowedLine);
  }

  if (lightLine !== null) {
    lines.push(lightLine);
  }

  if (darkLine !== null) {
    lines.push(darkLine);
  }

  if (colors.oklchTolerance !== undefined) {
    lines.push(`- **OKLCH Tolerance:** \`${colors.oklchTolerance}\``);
  }

  return lines.length > 1 ? lines.join('\n') : null;
}

function formatTypographySection(typography: NonNullable<DesignSpec['typography']>) {
  const lines = ['### Typography'];

  if (typography.allowedFonts.length > 0) {
    lines.push(
      `- **Allowed Fonts:** ${typography.allowedFonts.map((font) => `\`${font}\``).join(', ')}`,
    );
  }

  if (typography.allowedSizesPx !== undefined && typography.allowedSizesPx.length > 0) {
    lines.push(
      `- **Allowed Sizes:** ${typography.allowedSizesPx.map((size) => `\`${size}px\``).join(', ')}`,
    );
  }

  if (typography.bodySizeRangePx !== undefined) {
    lines.push(
      `- **Body Size Range:** ${typography.bodySizeRangePx.min}–${typography.bodySizeRangePx.max}px`,
    );
  }

  return lines.length > 1 ? lines.join('\n') : null;
}

function formatSummaryHeader(spec: DesignSpec, summary?: DesignSpecSummary | null) {
  const lines = [`## Design Spec: ${spec.name}`, `- **Source:** \`${spec.source}\``];

  const path = spec.path ?? summary?.path;

  if (path !== undefined && path.length > 0) {
    lines.push(`- **Path:** \`${path}\``);
  }

  if (summary !== undefined && summary !== null) {
    lines.push(`- **Origin:** \`${summary.origin}\``);

    lines.push(
      `- **Tokens / Forbidden:** ${summary.tokenCount} token(s), ${summary.forbiddenCount} forbidden pattern(s)`,
    );
  }

  return lines.join('\n');
}

export function formatDesignSpecForAgent(
  spec: DesignSpec | null,
  summary?: DesignSpecSummary | null,
) {
  if (spec === null) {
    const lines = [
      '## Design Spec',
      '- **Status:** No contract bound (auto `:root` baseline mode).',
    ];

    if (summary !== undefined && summary !== null) {
      lines.push(`- **Origin:** \`${summary.origin}\``);
    }

    return lines.join('\n');
  }

  const sections = [formatSummaryHeader(spec, summary)];

  if (spec.colors !== undefined) {
    const colorsSection = formatColorsSection(spec.colors);

    if (colorsSection !== null) {
      sections.push(colorsSection);
    }
  }

  if (spec.typography !== undefined) {
    const typographySection = formatTypographySection(spec.typography);

    if (typographySection !== null) {
      sections.push(typographySection);
    }
  }

  if (spec.radii !== undefined && spec.radii.allowedPx.length > 0) {
    sections.push(
      [
        '### Radii',
        `- **Allowed:** ${spec.radii.allowedPx.map((radius) => `\`${radius}px\``).join(', ')}`,
      ].join('\n'),
    );
  }

  if (spec.forbidden !== undefined && spec.forbidden.length > 0) {
    sections.push(
      ['### Forbidden Patterns', ...spec.forbidden.map((pattern) => `- \`${pattern}\``)].join('\n'),
    );
  }

  if (spec.notes !== undefined && spec.notes.length > 0) {
    sections.push(['### Notes', ...spec.notes.map((note) => `- ${note}`)].join('\n'));
  }

  return sections.join('\n\n');
}
