---
name: inquest
description: >-
  Audit and verify live web pages open in Chrome using the Inquest MCP bridge:
  run deterministic layout, overflow, contrast, design-drift, and slop inquests,
  inspect PageDossier tokens, bind DesignSpec contracts, hand off live pinned
  Probe elements and Review Notes, preview WCAG-guarded themes, run SEO/GEO
  audits, or troubleshoot Inquest MCP pairing.
---

# Inquest

Inquest connects over a local **Protocol v3 standard MCP JSON-RPC 2.0 transparent relay** (requiring Chrome extension `0.5.0+`) to the user's **live running Chrome tabs**, preserving authentication state, open modals, and multi-step UI state. It is **not** a headless browser and never clicks, types, navigates, or resizes the viewport.

## Tools Quick Reference

| Tool                           | Purpose                                                                           | Page Impact                          |
| ------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------ |
| `inquest_list_tabs`            | List authorized inspectable tabs (`localhost` + allowlisted origins)              | Read-only                            |
| `inquest_get_page_state`       | Read cached verdict, dossier, Design Spec, Review Notes, Probe, theme, AI status  | Read-only                            |
| `inquest_run`                  | Run deterministic layout, visual, contrast, design-drift, and slop audit          | Overlay if `showOverlay: true`       |
| `inquest_get_dossier`          | Extract `PageDossier` palette, `:root` tokens, typography, and regions            | Read-only                            |
| `inquest_probe_element`        | Inspect live pinned Probe element (omit `selector`) or a CSS selector             | Highlight if `highlight: true`       |
| `inquest_capture_viewport`     | Capture JPEG screenshot of the active authorized tab                              | Read-only (hides overlay by default) |
| `inquest_focus_target`         | Scroll to and highlight one `findingId` or `selector`                             | Scrolls & highlights target          |
| `inquest_clear_overlay`        | Clear overlays, highlights, Probe, and theme preview (`clearNotes` default false) | Clears injected UI                   |
| `inquest_preview_theme`        | Preview a preset or partial WCAG-guarded theme patch and return `:root` CSS       | Injects preview stylesheet           |
| `inquest_restore_theme`        | Remove active temporary theme preview stylesheet and attributes                   | Restores original theme              |
| `inquest_get_design_spec`      | Read the bound `DesignSpec` contract for the target tab origin                    | Read-only                            |
| `inquest_set_design_spec`      | Bind JSON `spec`, parse `rawText`, `lockCurrentPage`, or `clear` origin contract  | Updates per-origin stored contract   |
| `inquest_get_review_notes`     | List pinned Review Notes on the route (`open`, `resolved`, or `all`)              | Read-only                            |
| `inquest_resolve_review_notes` | Resolve or reopen Review Notes by ID with an optional resolution note             | Updates route note status            |
| `inquest_run_seo_geo`          | Run deterministic SEO/GEO audit with optional network probes and diff baseline    | Read-only (anonymous same-origin)    |
| `inquest_get_seo_geo_report`   | Read cached SEO/GEO report and optional AI advice without re-running probes       | Read-only                            |

## Workflow Routing

Read the matching reference file before running multi-step flows:

| When the user wants to...                                                       | Read                                  |
| ------------------------------------------------------------------------------- | ------------------------------------- |
| Audit UI defects, design drift, slop, or verify code edits with diff baselines  | `references/audit-loop.md`            |
| Inspect a pinned Probe element, box model, CSSOM, source hints, or spacing      | `references/probe-handoff.md`         |
| Bind a `DESIGN.md` / CSS contract, audit drift/slop, or close Review Notes      | `references/design-spec.md`           |
| Run SEO/GEO audits, verify diffs, or simulate production crawl/AI checks        | `references/seo-geo-audit.md`         |
| Preview palettes, dark/light themes, WCAG contrast fixes, or export `:root` CSS | `references/theme-sandbox.md`         |
| Pair Chrome with MCP or resolve bridge/origin/tab errors                        | `references/setup-troubleshooting.md` |

## Mandatory Guardrails

1. **Silent re-verification:** After editing UI code, pass `showOverlay: false` to `inquest_run` (optionally with `includeDiff: true` and `includeSourceHints: true`) unless the user explicitly asks to see annotations on the page. This avoids interrupting the user or stopping an active Probe session.
2. **Never steal focus:** `inquest_capture_viewport` only captures the currently active tab in its window. If you receive `TAB_NOT_ACTIVE`, ask the user to activate that tab and retry.
3. **Preserve Review Notes on cleanup:** Call `inquest_clear_overlay` (which defaults `clearNotes: false`) or `inquest_restore_theme` at the end of exploratory work unless the user asks to leave overlays visible or explicitly remove Review Notes.
4. **Protect credentials:** Never read, print, log, or commit the pairing token stored in `~/.inquest/mcp-bridge.json`, and do not edit `~/.gemini/config/config.json`.
5. **Do not retry `PRO_REQUIRED`:** If a tool returns `PRO_REQUIRED`, stop retrying automatically. Report the feature, reason, and upgrade URL to the user and wait until they sign in or upgrade in the Inquest extension before calling that tool again.
