# Setup & Troubleshooting

## First-Time Pairing Checklist

1. Install and enable the **Judex** Chrome extension.
2. Open Judex **Options -> `#mcp`** and enable the **MCP Bridge**.
3. Save the generated `{ "port": ..., "token": "..." }` JSON to `~/.judex/mcp-bridge.json` and lock down file permissions:
   ```bash
   chmod 600 ~/.judex/mcp-bridge.json
   ```
   Never read, print, or commit the pairing token in `~/.judex/mcp-bridge.json`, and do not edit `~/.gemini/config/config.json`.
4. **Origin authorization:** `localhost`, `127.0.0.1`, and `[::1]` are auto-allowed. For staging/production or custom hostnames, enable **"Allow Agent on this site"** in the Judex Popup/Side Panel (or add the origin in Options `#mcp`).
5. Run `judex_list_tabs` to verify the bridge connection and see authorized tabs.

## Error Code Remediation

| Error Code                | Cause                                                                     | Remediation                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `EXTENSION_NOT_CONNECTED` | Chrome or Judex MCP Bridge is offline                                     | Open Chrome with Judex loaded, open Options `#mcp`, enable MCP Bridge, and wait for Connected status.       |
| `AUTH_FAILED`             | Missing or mismatched bridge token                                        | Re-save `~/.judex/mcp-bridge.json` (`chmod 600`) from Options `#mcp` and restart the MCP client.            |
| `PROTOCOL_MISMATCH`       | `@judexlabs/browser-extension-mcp` and extension protocol versions differ | Update/rebuild both `@judexlabs/browser-extension-mcp` and the Judex Chrome extension to matching versions. |
| `ORIGIN_NOT_ALLOWED`      | Target tab origin is not allowlisted                                      | Use `localhost`/`127.0.0.1`/`[::1]`, or enable "Allow Agent on this site" in the Judex Popup/Side Panel.    |
| `RESTRICTED_PAGE`         | Tab is `chrome://`, Chrome Web Store, or browser-internal                 | Switch to a standard `http://` or `https://` page.                                                          |
| `NO_AUTHORIZED_TAB`       | No open tab is authorized for inspection                                  | Open a `localhost` tab or allowlist the target origin in Judex Popup/Side Panel/Options `#mcp`.             |
| `AMBIGUOUS_TARGET_TAB`    | Multiple authorized tabs exist and active tab is unauthorized             | Pick a `tabId` from the returned candidate list (or `judex_list_tabs`) and pass it explicitly.              |
| `TAB_NOT_FOUND`           | Supplied `tabId` was closed or does not exist                             | Call `judex_list_tabs` to get a valid `tabId`.                                                              |
| `TAB_NOT_ACTIVE`          | `judex_capture_viewport` targeted a background tab                        | Ask the user to focus that tab in Chrome (Judex never steals focus) and retry.                              |
| `NO_PINNED_PROBE`         | No element is pinned, or HMR detached the pinned node                     | Pass an explicit `selector` to `judex_probe_element`, or ask the user to re-pin the element in Probe.       |
| `ELEMENT_NOT_FOUND`       | Selector matched no visible non-overlay element                           | Call `judex_get_dossier` or `judex_run_inquest` to verify selectors, or confirm page state.                 |
| `INJECTION_FAILED`        | Content script could not attach to the tab                                | Reload the target tab in Chrome and retry.                                                                  |
| `EXECUTION_FAILED`        | Unexpected runtime or argument validation error                           | Check tool parameters and current page state, then retry.                                                   |
| `TIMEOUT`                 | Extension did not respond within the timeout window                       | Confirm Chrome is responsive and the tab is not paused at a DevTools debugger breakpoint.                   |
