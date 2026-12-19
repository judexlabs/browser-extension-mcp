import { ALL_PALETTE_ROLES, type PaletteRole } from '../dossier/palette.ts';
import type { ThemePatch } from '../theme-patch.ts';

const CSS_CUSTOM_PROP_RE = /^--[a-zA-Z0-9_-]+$/;

const CANONICAL_ROLE_TOKENS: Record<PaletteRole, string> = {
  canvas: '--color-canvas',
  surface: '--color-surface',
  surfaceSubtle: '--color-surface-subtle',
  textPrimary: '--color-text-primary',
  textMuted: '--color-text-muted',
  border: '--color-border',
  accent: '--color-accent',
  accentText: '--color-accent-text',
};

/**
 * Pure `:root` CSS serializer for ThemePatch values without WCAG normalization.
 */
export function serializeThemePatchCss(
  patch: ThemePatch,
  matchedTokens?: ReadonlyArray<{ name: string; role: PaletteRole }>,
) {
  const emitted = new Set<string>();
  const lines: string[] = [];

  function pushDecl(name: string, value: string) {
    if (!CSS_CUSTOM_PROP_RE.test(name) || emitted.has(name)) {
      return;
    }

    emitted.add(name);

    lines.push(`  ${name}: ${value};`);
  }

  for (const role of ALL_PALETTE_ROLES) {
    pushDecl(CANONICAL_ROLE_TOKENS[role], patch.roles[role]);
  }

  if (matchedTokens !== undefined) {
    for (const token of matchedTokens) {
      const value = patch.tokenOverrides?.[token.name] ?? patch.roles[token.role];

      pushDecl(token.name, value);
    }
  }

  if (patch.tokenOverrides !== undefined) {
    for (const [name, value] of Object.entries(patch.tokenOverrides)) {
      pushDecl(name, value);
    }
  }

  return `:root {\n${lines.join('\n')}\n}\n`;
}
