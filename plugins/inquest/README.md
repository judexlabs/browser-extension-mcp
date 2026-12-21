<p><img src="./assets/logo.svg" alt="Inquest logo" width="48" height="48" /></p>

# Inquest Plugin

Connect your coding agent to live Chrome tabs via the Inquest MCP bridge (`@judexlabs/inquest-mcp`) to run deterministic UI audits, inspect pinned Probe elements, and preview WCAG-guarded themes in place.

## Prerequisites

- **Google Chrome** with the **Inquest** extension installed
- **Node.js `>=22.18.0`** (for `npx -y @judexlabs/inquest-mcp`)
- Local bridge pairing auto-managed in **`~/.inquest/mcp-bridge.json`** (`0600` permissions, created automatically by `@judexlabs/inquest-mcp` on first boot; toggle **MCP Bridge** on in the Inquest Popup, Side Panel, or Options `#mcp` to pair). Uses a strict first-pair lock — click **Unpair** or run `npx -y @judexlabs/inquest-mcp --reset-pairing` to switch browsers or Chrome profiles.

## Capabilities

- **Live Inquest & Dossier:** Audit layout overflow, clipping, occlusion, contrast, and interaction defects (`inquest_run`, `inquest_get_dossier`, `inquest_capture_viewport`).
- **Probe Handoff:** Inspect elements pinned by the user in Chrome Probe with computed styles, CSSOM rules, and pairwise spacing (`inquest_probe_element`).
- **Theme Sandbox:** Preview WCAG 2.1-guarded color presets or custom token patches live and export `:root` CSS (`inquest_preview_theme`, `inquest_restore_theme`).

## Starter Prompts

- `Run an Inquest audit on my open localhost tab and fix the top defects`
- `Inspect the element I pinned with Inquest Probe and explain its layout`
- `Preview a high-contrast theme in place with Inquest before editing CSS`
