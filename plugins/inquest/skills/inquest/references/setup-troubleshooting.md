# Setup & Troubleshooting

## First-Time Pairing Checklist

1. Install and enable the **Inquest** Chrome extension (**`0.5.0+`** required for Protocol v3 standard MCP JSON-RPC 2.0 transparent relay).
2. Start your MCP client so `@judexlabs/inquest-mcp` automatically creates `~/.inquest/mcp-bridge.json` with `0600` permissions inside `~/.inquest/` (`0700`) and relays standard MCP JSON-RPC 2.0 requests over `127.0.0.1:17395` (also caching extension-provided tool schemas in `~/.inquest/tools-cache.json`). (Starting the extension first also works — it waits and auto-pairs once the MCP server boots.)
3. Open the Inquest **Popup**, **Side Panel**, or **Options -> `#mcp`** and toggle **MCP Bridge** on to complete one-click auto-pairing. No file copying or agent restart is required.
   Never read, print, or commit the pairing token in `~/.inquest/mcp-bridge.json`, and do not edit `~/.gemini/config/config.json`.
4. **Switching browsers / profiles (first-pair lock):** Once paired, subsequent `pair` requests from other extensions or Chrome profiles are rejected with `PAIRING_LOCKED`. Click **Unpair** in the paired browser or run:
   ```bash
   npx -y @judexlabs/inquest-mcp --reset-pairing
   ```
   Running MCP hubs detect the reset automatically without restarting your agent.
5. **Origin authorization:** `localhost`, `127.0.0.1`, and `[::1]` are auto-allowed. For staging/production or custom hostnames, enable **"Allow Agent on this site"** in the Inquest Popup/Side Panel (or add the origin in Options `#mcp`).
6. Run `inquest_list_tabs` to verify the bridge connection and see authorized tabs.

## Error Code Remediation

| Error Code                | Cause                                                                                       | Remediation                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXTENSION_NOT_CONNECTED` | Chrome or Inquest MCP Bridge is offline                                                     | Ensure Chrome is running with Inquest loaded, turn on MCP Bridge in Popup, Side Panel, or Options `#mcp`, and wait for Connected status to auto-pair. |
| `AUTH_FAILED`             | Bridge pairing is out of sync after a reset or token rotation                               | Open Inquest Options `#mcp` and click **Re-pair**, or run `npx -y @judexlabs/inquest-mcp --reset-pairing`.                                            |
| `PAIRING_LOCKED`          | Bridge is already paired with another extension origin or Chrome profile                    | Unpair in the original paired browser, or run `npx -y @judexlabs/inquest-mcp --reset-pairing` (no agent restart required), then retry pairing.        |
| `PROTOCOL_MISMATCH`       | `@judexlabs/inquest-mcp` Protocol v3 requires Chrome extension `0.5.0+` (close code `4003`) | Update the Inquest Chrome extension to `0.5.0+` and `@judexlabs/inquest-mcp` to matching Protocol v3 versions.                                        |
| `ORIGIN_NOT_ALLOWED`      | Target tab origin is not allowlisted                                                        | Use `localhost`/`127.0.0.1`/`[::1]`, or enable "Allow Agent on this site" in the Inquest Popup/Side Panel.                                            |
| `RESTRICTED_PAGE`         | Tab is `chrome://`, Chrome Web Store, or browser-internal                                   | Switch to a standard `http://` or `https://` page.                                                                                                    |
| `NO_AUTHORIZED_TAB`       | No open tab is authorized for inspection                                                    | Open a `localhost` tab or allowlist the target origin in Inquest Popup/Side Panel/Options `#mcp`.                                                     |
| `AMBIGUOUS_TARGET_TAB`    | Multiple authorized tabs exist and active tab is unauthorized                               | Pick a `tabId` from the returned candidate list (or `inquest_list_tabs`) and pass it explicitly.                                                      |
| `TAB_NOT_FOUND`           | Supplied `tabId` was closed or does not exist                                               | Call `inquest_list_tabs` to get a valid `tabId`.                                                                                                      |
| `TAB_NOT_ACTIVE`          | `inquest_capture_viewport` targeted a background tab                                        | Ask the user to focus that tab in Chrome (Inquest never steals focus) and retry.                                                                      |
| `NO_PINNED_PROBE`         | No element is pinned, or HMR detached the pinned node                                       | Pass an explicit `selector` to `inquest_probe_element`, or ask the user to re-pin the element in Probe.                                               |
| `ELEMENT_NOT_FOUND`       | Selector matched no visible non-overlay element                                             | Call `inquest_get_dossier` or `inquest_run` to verify selectors, or confirm page state.                                                               |
| `INJECTION_FAILED`        | Content script could not attach to the tab                                                  | Reload the target tab in Chrome and retry.                                                                                                            |
| `EXECUTION_FAILED`        | Unexpected runtime or argument validation error                                             | Check tool parameters and current page state, then retry.                                                                                             |
| `TIMEOUT`                 | Extension did not respond within the timeout window                                         | Confirm Chrome is responsive and the tab is not paused at a DevTools debugger breakpoint.                                                             |
| `PRO_REQUIRED`            | Feature requires an active Pro trial or subscription                                        | Do not retry automatically; share the feature, reason, and upgrade URL with the user so they can sign in or upgrade in the Inquest extension.         |
