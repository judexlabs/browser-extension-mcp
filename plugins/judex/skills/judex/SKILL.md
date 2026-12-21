---
name: judex
description: >-
  Audit and verify live web pages open in Chrome using the Judex MCP bridge:
  run deterministic layout, overflow, contrast, design-drift, and slop inquests,
  inspect PageDossier tokens, bind DesignSpec contracts, hand off live pinned
  Probe elements and Review Notes, preview WCAG-guarded themes, or troubleshoot
  Judex MCP pairing.
---

# Judex

Judex connects over a local MCP bridge to the user's **live running Chrome tabs**, preserving authentication state, open modals, and multi-step UI state. It is **not** a headless browser and never clicks, types, navigates, or resizes the viewport.

## Tools Quick Reference

| Tool                         | Purpose                                                                           | Page Impact                          |
| ---------------------------- | --------------------------------------------------------------------------------- | ------------------------------------ |
| `judex_list_tabs`            | List authorized inspectable tabs (`localhost` + allowlisted origins)              | Read-only                            |
| `judex_get_page_state`       | Read cached verdict, dossier, Design Spec, Review Notes, Probe, theme, AI status  | Read-only                            |
| `judex_run_inquest`          | Run deterministic layout, visual, contrast, design-drift, and slop audit          | Overlay if `showOverlay: true`       |
| `judex_get_dossier`          | Extract `PageDossier` palette, `:root` tokens, typography, and regions            | Read-only                            |
| `judex_probe_element`        | Inspect live pinned Probe element (omit `selector`) or a CSS selector             | Highlight if `highlight: true`       |
| `judex_capture_viewport`     | Capture JPEG screenshot of the active authorized tab                              | Read-only (hides overlay by default) |
| `judex_focus_target`         | Scroll to and highlight one `findingId` or `selector`                             | Scrolls & highlights target          |
| `judex_clear_overlay`        | Clear overlays, highlights, Probe, and theme preview (`clearNotes` default false) | Clears injected UI                   |
| `judex_preview_theme`        | Preview a preset or partial WCAG-guarded theme patch and return `:root` CSS       | Injects preview stylesheet           |
| `judex_restore_theme`        | Remove active temporary theme preview stylesheet and attributes                   | Restores original theme              |
| `judex_get_design_spec`      | Read the bound `DesignSpec` contract for the target tab origin                    | Read-only                            |
| `judex_set_design_spec`      | Bind JSON `spec`, parse `rawText`, `lockCurrentPage`, or `clear` origin contract  | Updates per-origin stored contract   |
| `judex_get_review_notes`     | List pinned Review Notes on the route (`open`, `resolved`, or `all`)              | Read-only                            |
| `judex_resolve_review_notes` | Resolve or reopen Review Notes by ID with an optional resolution note             | Updates route note status            |

## Workflow Routing

Read the matching reference file before running multi-step flows:

| When the user wants to...                                                       | Read                                  |
| ------------------------------------------------------------------------------- | ------------------------------------- |
| Audit UI defects, design drift, slop, or verify code edits with diff baselines  | `references/audit-loop.md`            |
| Inspect a pinned Probe element, box model, CSSOM, source hints, or spacing      | `references/probe-handoff.md`         |
| Bind a `DESIGN.md` / CSS contract, audit drift/slop, or close Review Notes      | `references/design-spec.md`           |
| Preview palettes, dark/light themes, WCAG contrast fixes, or export `:root` CSS | `references/theme-sandbox.md`         |
| Pair Chrome with MCP or resolve bridge/origin/tab errors                        | `references/setup-troubleshooting.md` |

## Mandatory Guardrails

1. **Silent re-verification:** After editing UI code, pass `showOverlay: false` to `judex_run_inquest` (optionally with `includeDiff: true` and `includeSourceHints: true`) unless the user explicitly asks to see annotations on the page. This avoids interrupting the user or stopping an active Probe session.
2. **Never steal focus:** `judex_capture_viewport` only captures the currently active tab in its window. If you receive `TAB_NOT_ACTIVE`, ask the user to activate that tab and retry.
3. **Preserve Review Notes on cleanup:** Call `judex_clear_overlay` (which defaults `clearNotes: false`) or `judex_restore_theme` at the end of exploratory work unless the user asks to leave overlays visible or explicitly remove Review Notes.
4. **Protect credentials:** Never read, print, log, or commit the pairing token stored in `~/.judex/mcp-bridge.json`, and do not edit `~/.gemini/config/config.json`.
