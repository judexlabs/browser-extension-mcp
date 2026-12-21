# `@judexlabs/browser-extension-mcp`

MCP server and DeepSeek Harness plugin bundle for **Judex** — connect coding agents to your live Chrome tabs for deterministic layout, overflow, contrast, and interaction audits, pinned Probe element inspection, and WCAG-guarded theme previews.

Prerequisites: **Google Chrome** with the **Judex** extension installed, and **Node.js `>=22.18.0`**.

## Quick Start

### Universal Agent Prompt

```text
Fetch https://raw.githubusercontent.com/judexlabs/browser-extension-mcp/release/INSTALL.md and follow it to install the Judex MCP server (@judexlabs/browser-extension-mcp) and skill for my current agent harness.
```

### Harness Install Commands

- **Antigravity:**
  ```bash
  agy plugin install https://github.com/judexlabs/browser-extension-mcp/tree/release/plugins/judex
  ```
- **Claude Code:**
  ```text
  /plugin marketplace add judexlabs/browser-extension-mcp
  /plugin install judex@judex
  ```
- **Codex:**
  ```bash
  codex plugin marketplace add judexlabs/browser-extension-mcp
  codex plugin add judex@judex
  ```
- **DeepSeek Harness (`dsh`):**
  ```bash
  dsh plugin --profile web add @judexlabs/browser-extension-mcp
  # For desktop profile:
  # dsh plugin --profile desktop add @judexlabs/browser-extension-mcp
  ```

### Standard MCP Client Config

```json
{
  "mcpServers": {
    "judex": {
      "command": "npx",
      "args": ["-y", "@judexlabs/browser-extension-mcp"]
    }
  }
}
```

## Pairing

On first boot, `@judexlabs/browser-extension-mcp` automatically creates `~/.judex/mcp-bridge.json` with `0600` permissions. Open the Judex Chrome extension **Popup**, **Side Panel**, or **Options `#mcp`** and toggle **MCP Bridge** on for one-click auto-pairing — no file copying or agent restart required.

Pairing uses a strict first-pair lock. To switch browsers or Chrome profiles (or recover after reinstalling the extension), click **Unpair** in the paired browser or run:

```bash
npx -y @judexlabs/browser-extension-mcp --reset-pairing
```

`localhost`, `127.0.0.1`, and `[::1]` origins are authorized automatically. Never print, log, or commit the pairing token.

For full instructions, fallback options, and troubleshooting, see [`INSTALL.md`](https://github.com/judexlabs/browser-extension-mcp/blob/release/INSTALL.md).
