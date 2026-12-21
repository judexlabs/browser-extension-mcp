<p><img src="./assets/logo.svg" alt="Judex logo" width="48" height="48" /></p>

# Judex Plugin

Connect your coding agent to live Chrome tabs via the Judex MCP bridge (`@judexlabs/browser-extension-mcp`) to run deterministic UI audits, inspect pinned Probe elements, and preview WCAG-guarded themes in place.

## Prerequisites

- **Google Chrome** with the **Judex** extension installed
- **Node.js `>=22.18.0`** (for `npx -y @judexlabs/browser-extension-mcp`)
- Local bridge pairing auto-managed in **`~/.judex/mcp-bridge.json`** (`0600` permissions, created automatically by `@judexlabs/browser-extension-mcp` on first boot; toggle **MCP Bridge** on in the Judex Popup, Side Panel, or Options `#mcp` to pair). Uses a strict first-pair lock — click **Unpair** or run `npx -y @judexlabs/browser-extension-mcp --reset-pairing` to switch browsers or Chrome profiles.

## Capabilities

- **Live Inquest & Dossier:** Audit layout overflow, clipping, occlusion, contrast, and interaction defects (`judex_run_inquest`, `judex_get_dossier`, `judex_capture_viewport`).
- **Probe Handoff:** Inspect elements pinned by the user in Chrome Probe with computed styles, CSSOM rules, and pairwise spacing (`judex_probe_element`).
- **Theme Sandbox:** Preview WCAG 2.1-guarded color presets or custom token patches live and export `:root` CSS (`judex_preview_theme`, `judex_restore_theme`).

## Starter Prompts

- `Run a Judex inquest on my open localhost tab and fix the top defects`
- `Inspect the element I pinned with Judex Probe and explain its layout`
- `Preview a high-contrast theme in place with Judex before editing CSS`
