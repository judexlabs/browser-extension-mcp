# `@judexlabs/inquest-mcp`

MCP server and DeepSeek Harness plugin bundle for **Inquest** — connect coding agents to your live Chrome tabs for deterministic layout, overflow, contrast, and interaction audits, pinned Probe element inspection, and WCAG-guarded theme previews.

Prerequisites: **Google Chrome** with the **Inquest** extension installed, and **Node.js `>=22.18.0`**.

## Quick Start

### Universal Agent Prompt

```text
Fetch https://raw.githubusercontent.com/judexlabs/inquest-mcp/release/INSTALL.md and follow it to install the Inquest MCP server (@judexlabs/inquest-mcp) and skill for my current agent harness.
```

### Harness Install Commands

- **Antigravity:**
  ```bash
  agy plugin install https://github.com/judexlabs/inquest-mcp/tree/release/plugins/inquest
  ```
- **Claude Code:**
  ```text
  /plugin marketplace add judexlabs/inquest-mcp
  /plugin install inquest@inquest
  ```
- **Codex:**
  ```bash
  codex plugin marketplace add judexlabs/inquest-mcp
  codex plugin add inquest@inquest
  ```
- **DeepSeek Harness (`dsh`):**
  ```bash
  dsh plugin --profile web add @judexlabs/inquest-mcp
  # For desktop profile:
  # dsh plugin --profile desktop add @judexlabs/inquest-mcp
  ```

### Standard MCP Client Config

```json
{
  "mcpServers": {
    "inquest": {
      "command": "npx",
      "args": ["-y", "@judexlabs/inquest-mcp"]
    }
  }
}
```

## Pairing

On first boot, `@judexlabs/inquest-mcp` automatically creates `~/.inquest/mcp-bridge.json` with `0600` permissions. Open the Inquest Chrome extension **Popup**, **Side Panel**, or **Options `#mcp`** and toggle **MCP Bridge** on for one-click auto-pairing — no file copying or agent restart required.

Pairing uses a strict first-pair lock. To switch browsers or Chrome profiles (or recover after reinstalling the extension), click **Unpair** in the paired browser or run:

```bash
npx -y @judexlabs/inquest-mcp --reset-pairing
```

`localhost`, `127.0.0.1`, and `[::1]` origins are authorized automatically. Never print, log, or commit the pairing token.

For full instructions, fallback options, and troubleshooting, see [`INSTALL.md`](https://github.com/judexlabs/inquest-mcp/blob/release/INSTALL.md).
