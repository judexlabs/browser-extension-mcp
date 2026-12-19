# Theme Sandbox Workflow

Use this workflow to test palette adjustments, light/dark modes, and WCAG contrast fixes live in Chrome before editing project CSS.

## 1. Inspect Current Tokens & Palette

- Call `judex_get_dossier` first to read the page's active `:root` CSS custom properties, sampled palette roles, and mode.

## 2. Preview a Preset or Custom Patch

Call `judex_preview_theme` with either:

- **Built-in `presetId`:**
  - `local-fix`
  - `warm-editorial`
  - `precision-slate`
  - `deep-obsidian`
  - `high-contrast`
- **Custom `patch` object:**
  - `name` (required string)
  - `targetMode` (required `'light' | 'dark'`)
  - `rationale` (required string)
  - `roles` (required object—may be `{}` or a partial subset of `canvas`, `surface`, `surfaceSubtle`, `textPrimary`, `textMuted`, `border`, `accent`, `accentText`)
  - `tokenOverrides` (optional `Record<string, string>` of explicit CSS variable overrides)

## 3. Check WCAG Guardrails & Compare Original

- Inspect `wcagAdjusted` and `wcagNotes` in the tool response. Judex automatically clamps/adjusts colors that fail WCAG 2.1 contrast thresholds and records what changed.
- Call `judex_preview_theme({ comparingOriginal: true })` (or `false`) to toggle the live before/after comparison on the tab without losing the active patch.

## 4. Commit or Restore

- Once the user approves the look, copy/adapt the returned `:root` CSS variables into the project's stylesheet or theme tokens.
- Call `judex_restore_theme` (or `judex_clear_overlay`) to remove the injected preview stylesheet unless the user wants to keep previewing.
