# Installing Inquest (`@judexlabs/inquest-mcp` + `inquest` Skill)

Universal one-line prompt for any coding agent:

```text
Fetch https://raw.githubusercontent.com/judexlabs/inquest-mcp/release/INSTALL.md and follow it to install the Inquest MCP server (@judexlabs/inquest-mcp) and skill for my current agent harness.
```

Prerequisites: **Google Chrome** with the **Inquest** extension installed, and **Node.js `>=22.18.0`**.

---

## 1. Harness Identification & Installation Matrix

Identify your current agent harness and run its native installation path:

### Antigravity

```bash
agy plugin install https://github.com/judexlabs/inquest-mcp/tree/release/plugins/inquest
```

### Claude Code

Run in Claude Code:

```text
/plugin marketplace add judexlabs/inquest-mcp
/plugin install inquest@inquest
```

### Codex

```bash
codex plugin marketplace add judexlabs/inquest-mcp
codex plugin add inquest@inquest
```

### DeepSeek Harness (`dsh`)

```bash
dsh plugin --profile web add @judexlabs/inquest-mcp
# For desktop profile:
# dsh plugin --profile desktop add @judexlabs/inquest-mcp
```

### Other Harnesses (Cursor, Windsurf, OpenCode, Gemini CLI, etc.)

1. Install the canonical `inquest` skill:

   ```bash
   npx -y skills add https://github.com/judexlabs/inquest-mcp/tree/release/plugins/inquest --skill inquest
   ```

   If your `skills` CLI version does not support `tree/` subpaths, use the full-depth fallback:

   ```bash
   npx -y skills add judexlabs/inquest-mcp --full-depth --skill inquest
   ```

2. Register the Inquest MCP server in your harness's standard `mcpServers` config:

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

---

## 2. Zero-Copy One-Click Bridge Pairing

`@judexlabs/inquest-mcp` automatically creates `~/.inquest/mcp-bridge.json` (with `0600` file permissions inside a `0700` `~/.inquest/` directory) on first boot, so no file copying, manual `chmod`, or secrets in plugin/MCP client configs are needed.

1. Start or restart your agent harness so `@judexlabs/inquest-mcp` initializes `~/.inquest/mcp-bridge.json` (starting the extension first also works — it auto-pairs as soon as the MCP server starts).
2. Open the **Inquest** Chrome extension **Popup**, **Side Panel**, or **Options `#mcp`** and toggle **MCP Bridge** on to complete one-click auto-pairing.
3. Pairing uses a **strict first-pair lock**: once paired, subsequent `pair` attempts from other extensions or Chrome profiles are rejected with `PAIRING_LOCKED`. To switch browsers/profiles or recover after reinstalling the extension, click **Unpair** in the paired browser or run:

   ```bash
   npx -y @judexlabs/inquest-mcp --reset-pairing
   ```

   Running MCP hubs detect the reset automatically without restarting your agent.

4. `localhost`, `127.0.0.1`, and `[::1]` origins are authorized automatically. For non-local URLs, enable **Allow Agent on this site** in the Inquest Popup or Side Panel.

---

## 3. Safety Rules

- **Do NOT directly edit `~/.gemini/config/config.json`** or other protected harness-managed configuration files when native plugin/CLI installers exist.
- **Never print, log, echo, commit, or expose the pairing token** from `~/.inquest/mcp-bridge.json` (and never embed raw tokens in environment variables, `.mcp.json`, `mcp_config.json`, or repository files).

---

## 4. Pre-Release / Local Checkout Fallback (Contributors)

If `@judexlabs/inquest-mcp` is not yet published or you are testing unreleased changes from a local repository clone:

1. Build the MCP package locally:

   ```bash
   pnpm install
   pnpm --filter @judexlabs/inquest-mcp build
   ```

2. Point your MCP client configuration at the built entrypoint `packages/mcp/dist/cli.js`:

   ```json
   {
     "mcpServers": {
       "inquest": {
         "command": "node",
         "args": ["/absolute/path/to/inquest-mcp/packages/mcp/dist/cli.js"]
       }
     }
   }
   ```

3. For DeepSeek Harness local testing, link the local package directly:

   ```bash
   dsh plugin --profile web add link:/absolute/path/to/inquest-mcp/packages/mcp
   # For desktop profile:
   # dsh plugin --profile desktop add link:/absolute/path/to/inquest-mcp/packages/mcp
   ```

---

## 5. Verification

After restarting or reloading your harness so the MCP server and skill are active, call:

```text
inquest_list_tabs
```

Confirm that the bridge connects without `EXTENSION_NOT_CONNECTED`, `AUTH_FAILED`, or `PAIRING_LOCKED` and returns your authorized open Chrome tabs (such as `localhost`).
