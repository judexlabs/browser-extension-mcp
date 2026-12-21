# Audit & Verification Loop

Use this loop to audit live Chrome tabs, investigate defects, and verify UI fixes without guessing from source code.

## 1. Discover the Target Tab

- Call `inquest_list_tabs` to inspect authorized `localhost` and allowlisted tabs.
- If multiple tabs match, prefer the `active: true` tab or pass an explicit `tabId` on subsequent calls.
- Optional fast check: call `inquest_get_page_state({ includeAiCritique: true })` to read cached verdict counts, dossier readiness, Design Spec summary, Review Notes counts, theme preview state, and any Stage 3 AI critique already run in the Inquest extension.

## 2. Run Deterministic Inquest & Extract Dossier

- Call `inquest_run` (defaults: `includeDossier: true`, `showOverlay: true`). Pass `includeDiff: true` to compare findings against the previous baseline for the route, `resetBaseline: true` to start a fresh baseline, and `includeSourceHints: true` to attach component/file hints when available.
- Narrow scope with `ruleGroups` when iterating on one area:
  - `hard-defects`: `layout/horizontal-overflow`, `layout/silent-text-clipping`, `layout/hit-test-occlusion`, `layout/element-collision`
  - `visual-order`: `style/low-contrast`, `layout/distorted-image`, `style/palette-disorder`, `layout/spacing-rhythm`, `layout/micro-misalignment`, `style/weak-hierarchy`
  - `interaction-craft`: `layout/small-touch-target`, `layout/stacking-z-index`, `interaction/missing-state-feedback`, `interaction/form-usability`
  - `design-drift`: `design-drift/color-token-bypass`, `design-drift/typography-drift`, `design-drift/radius-scale-drift`, `design-drift/forbidden-pattern`
  - `slop`: `slop/placeholder-or-dead-affordance`, `slop/fake-live-telemetry`, `slop/eyebrow-pill-spam`, `slop/heavy-ai-decoration`
- If you only need design tokens, color roles, typography, or layout regions without running rules, call `inquest_get_dossier`.

## 3. Visual Inspection & Defect Handoff

- Only call `inquest_capture_viewport` when visual/aesthetic judgment requires seeing rendered pixels (it hides overlays by default unless `includeOverlays: true`).
- To point the user to a specific defect in Chrome, call `inquest_focus_target` with `{ findingId }` (or `{ selector }`, never both).
- Check for user-pinned comments on the route with `inquest_get_review_notes({ status: 'open' })`; see `references/design-spec.md` for the full Review Notes loop.

## 4. Edit & Silent Re-Verification

1. Fix the issue in the project source code and wait for HMR/rebuild if needed.
2. Re-run `inquest_run({ showOverlay: false, includeDiff: true })` so verification does not flash boxes or cancel an active Probe, and inspect `fixed`, `persisted`, and `regressed` counts in the diff.
3. Confirm target findings are resolved and total `vetoCount`/`warnCount` did not regress.
4. Call `inquest_clear_overlay` when finished (defaults to `clearNotes: false` so user Review Notes stay intact) unless the user wants annotations left on screen.
