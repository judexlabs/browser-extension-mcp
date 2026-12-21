# Design Spec, Drift/Slop Auditing & Review Notes

Use this workflow to bind a per-origin `DesignSpec` contract, audit design drift and generic UI slop, and close out pinned Review Notes left on a route.

## 1. Inspect or Bind a Design Spec Contract

- Call `judex_get_design_spec` to inspect the active contract for the tab's origin. When none is bound, Judex falls back to auto `:root` baseline mode.
- Call `judex_set_design_spec` with **exactly one** mode:
  1. `spec`: structured `DesignSpec` JSON (`name`, `source`, optional `colors`, `typography`, `radii`, `forbidden`, `notes`).
  2. `rawText`: text from a `DESIGN.md` document or CSS custom properties, with optional `format: 'auto' | 'design-md' | 'css-tokens'`.
  3. `lockCurrentPage: true`: snapshot the current tab's palette, typography, and radii as the origin baseline contract.
  4. `clear: true`: remove the stored contract and return to auto `:root` baseline mode.

## 2. Audit Design Drift & Slop

Run `judex_run_inquest({ ruleGroups: ['design-drift', 'slop'], showOverlay: false, includeSourceHints: true })`:

- **`design-drift`:**
  - `design-drift/color-token-bypass` — off-palette or bypassed color tokens
  - `design-drift/typography-drift` — fonts or sizes outside the contract
  - `design-drift/radius-scale-drift` — corner radii outside allowed scale
  - `design-drift/forbidden-pattern` — patterns explicitly disallowed by the contract (`gradient-text`, `heavy-backdrop-blur`, `native-select`, `three-col-icon-cards`, `inline-hardcoded-style`, `drop-shadow-glow`)
- **`slop`:**
  - `slop/placeholder-or-dead-affordance` — dead links, placeholder copy, or inert controls
  - `slop/fake-live-telemetry` — pulsing status dots or synthetic telemetry cues
  - `slop/eyebrow-pill-spam` — repetitive decorative pill eyebrows above headings
  - `slop/heavy-ai-decoration` — excessive glowing/blurred decorative layering or `transition: all`

## 3. Close Out Review Notes

1. Call `judex_get_review_notes({ status: 'open' })` (or `'resolved'` / `'all'`) to read comments pinned by the user on the current route, including `selector`, `detached` status, and any `sourceHint`.
2. Fix the referenced components or styles in source code.
3. Re-verify silently with `judex_run_inquest({ showOverlay: false, includeDiff: true })` and confirm no regressions in `diff`.
4. Mark completed notes with `judex_resolve_review_notes({ noteIds: [...], resolutionNote: '...', status: 'resolved' })`. Pass `status: 'open'` to reopen a note.
5. Call `judex_clear_overlay` when done; it defaults to `clearNotes: false` so Review Notes are preserved unless the user explicitly asks to clear them (`clearNotes: true`).

## Compatibility Note

If a connected Chrome extension is an older release (such as `0.1.0`) and returns `Unknown MCP method` or `Invalid ruleGroups parameter`, upgrade and reload the Judex Chrome extension to match `@judexlabs/browser-extension-mcp`.
