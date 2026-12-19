# Judex MCP Rules

- When the UI being edited is open in Chrome and Judex MCP tools are available, verify layout, overflow, occlusion, and contrast with `judex_run_inquest` instead of guessing from code.
- Pass `showOverlay: false` when re-verifying after code edits unless the user explicitly asks to display overlays.
- When the user refers to a selected/pinned element or spacing on the page, call `judex_probe_element` without `selector` first to read the live pinned Probe.
- Never attempt to steal tab focus on `TAB_NOT_ACTIVE`; ask the user to activate the tab, and clean up overlays or theme previews with `judex_clear_overlay` / `judex_restore_theme` when done.
- Never read, print, log, or commit the pairing token in `~/.judex/mcp-bridge.json`, and do not edit `~/.gemini/config/config.json`.
