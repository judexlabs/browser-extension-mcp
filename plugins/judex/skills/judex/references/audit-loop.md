# Audit & Verification Loop

Use this loop to audit live Chrome tabs, investigate defects, and verify UI fixes without guessing from source code.

## 1. Discover the Target Tab

- Call `judex_list_tabs` to inspect authorized `localhost` and allowlisted tabs.
- If multiple tabs match, prefer the `active: true` tab or pass an explicit `tabId` on subsequent calls.
- Optional fast check: call `judex_get_page_state({ includeAiCritique: true })` to read cached verdict counts, dossier readiness, theme preview state, and any Stage 3 AI critique already run in the Judex extension.

## 2. Run Deterministic Inquest & Extract Dossier

- Call `judex_run_inquest` (defaults: `includeDossier: true`, `showOverlay: true`).
- Narrow scope with `ruleGroups` when iterating on one area:
  - `hard-defects`: `layout/horizontal-overflow`, `layout/silent-text-clipping`, `layout/hit-test-occlusion`, `layout/element-collision`
  - `visual-order`: `style/low-contrast`, `layout/distorted-image`, `style/palette-disorder`, `layout/spacing-rhythm`, `layout/micro-misalignment`, `style/weak-hierarchy`
  - `interaction-craft`: `layout/small-touch-target`, `layout/stacking-z-index`, `interaction/missing-state-feedback`, `interaction/form-usability`
- If you only need design tokens, color roles, typography, or layout regions without running rules, call `judex_get_dossier`.

## 3. Visual Inspection & Defect Handoff

- Only call `judex_capture_viewport` when visual/aesthetic judgment requires seeing rendered pixels (it hides overlays by default unless `includeOverlays: true`).
- To point the user to a specific defect in Chrome, call `judex_focus_target` with `{ findingId }` (or `{ selector }`, never both).

## 4. Edit & Silent Re-Verification

1. Fix the issue in the project source code and wait for HMR/rebuild if needed.
2. Re-run `judex_run_inquest({ showOverlay: false })` so verification does not flash red boxes or cancel an active Probe.
3. Confirm target findings are resolved and total `vetoCount`/`warnCount` did not regress.
4. Call `judex_clear_overlay` when finished unless the user wants annotations left on screen.
