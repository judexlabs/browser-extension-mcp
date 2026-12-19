# Probe Handoff Workflow

Use this workflow when the user selects or pins an element in Chrome with Judex Probe and asks you to inspect, measure, or modify it.

## 1. Read the Live Pinned Probe (Omit `selector`)

- Call `judex_probe_element` **without** `selector` (pass `{}` or `{ tabId }`, optionally `detail: 'full'`).
- Judex resolves the live element pinned by the user in Chrome, along with any pinned peer element, and returns:
  - Box model dimensions, padding, border, margin, and viewport rect
  - Key computed styles (`display`, `position`, typography, colors, flex/grid properties)
  - Same-origin CSSOM matched rules and specificity context
  - Detected component/framework hints
  - Automatic `distance` measurements between the pinned element and its pinned peer

## 2. Fallbacks When Probe Is Unpinned or Detached

- **`NO_PINNED_PROBE`:** No element is pinned, or an HMR update detached the pinned DOM node.
  - Fallback: call `judex_probe_element` with an explicit CSS `selector` (plus optional `compareToSelector` for pairwise distance, `detail: 'summary' | 'full'`, and `highlight: true` if the user wants it highlighted).
  - Or ask the user to re-pin the target in Judex Probe.
- **`ELEMENT_NOT_FOUND`:** The explicit `selector` matched no visible non-overlay element.
  - Run `judex_get_dossier` or `judex_run_inquest` to inspect current selectors and regions, or confirm the page's current route/modal state with the user.
