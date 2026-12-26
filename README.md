<div align="center">
  <a href="https://judexlabs.com/inquest">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-light.svg" />
      <img alt="Inquest MCP" src="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-light.svg" width="48" height="48" />
    </picture>
  </a>
  <h1>Inquest MCP</h1>
  <p><strong>Open MIT protocol, loopback <code>127.0.0.1</code> stdio MCP server (16 tools), and multi-harness agent plugin for live Chrome UI auditing with Inquest.</strong></p>
  <p>
    <a href="https://judexlabs.com/inquest">Inquest Overview</a> &#183;
    <a href="https://judexlabs.com/docs/inquest/mcp">MCP Docs</a> &#183;
    <a href="./INSTALL.md">Install Guide</a> &#183;
    <a href="https://chromewebstore.google.com/detail/inquest/copoohfadmcdadhdghbckfnhaocpniid">Chrome Web Store</a> &#183;
    <a href="https://www.npmjs.com/package/@judexlabs/inquest-mcp">npm</a> &#183;
    <a href="https://github.com/orgs/judexlabs/discussions">Discussions</a>
  </p>
</div>

## Overview & Architecture

Connect coding agents directly to live, authorized Google Chrome tabs via the **Inquest** browser extension for zero-token deterministic layout, overflow, WCAG contrast, design-drift, slop, and SEO/GEO verification.

```text
Coding Agent <--stdio JSON-RPC--> @judexlabs/inquest-mcp (127.0.0.1 hub) <--WebSocket--> Inquest Extension <--Live DOM--> Authorized Chrome Tab
```

## 60-Second Quick Start

Universal one-line prompt for any coding agent:

```text
Fetch https://raw.githubusercontent.com/judexlabs/inquest-mcp/release/INSTALL.md and follow it to install the Inquest MCP server (@judexlabs/inquest-mcp) and skill for my current agent harness.
```

Native per-harness installation:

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
  ```
- **Other Harnesses (Cursor, Windsurf, OpenCode, Gemini CLI, etc.):**
  ```bash
  npx -y skills add https://github.com/judexlabs/inquest-mcp/tree/release/plugins/inquest --skill inquest
  ```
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

See [`INSTALL.md`](./INSTALL.md) for full pairing, troubleshooting, and local checkout instructions.

## All 16 MCP Tools

### Tabs, State & Deterministic Audit (4)

| Tool                     | Purpose                                                                                                                    |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| `inquest_list_tabs`      | List authorized inspectable browser tabs (`localhost` and allowlisted origins).                                            |
| `inquest_get_page_state` | Read cached probe, verdict, dossier, design spec, review notes, theme preview, and optional AI critique state.             |
| `inquest_run`            | Run deterministic layout, overflow, contrast, design-drift, and slop checks with optional baseline diff and `PageDossier`. |
| `inquest_get_dossier`    | Retrieve or extract the structured `PageDossier` (palette, `:root` tokens, typography, regions, interaction patterns).     |

### Element Inspection & Visuals (4)

| Tool                       | Purpose                                                                                                               |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `inquest_probe_element`    | Inspect the live pinned Probe element (or a CSS selector) with optional spacing measurement and source hints.         |
| `inquest_capture_viewport` | Capture the visible viewport of an active authorized tab as a JPEG (overlays hidden by default).                      |
| `inquest_focus_target`     | Scroll to and highlight a single `findingId` or CSS selector on the target tab.                                       |
| `inquest_clear_overlay`    | Clear audit overlays, highlights, active Probe, and theme preview (preserves Review Notes unless `clearNotes: true`). |

### Theme Sandbox (2)

| Tool                    | Purpose                                                                                                    |
| :---------------------- | :--------------------------------------------------------------------------------------------------------- |
| `inquest_preview_theme` | Preview a preset ID, partial WCAG-guarded theme patch, or original comparison mode and return `:root` CSS. |
| `inquest_restore_theme` | Remove the active theme preview stylesheet and attributes from the target tab.                             |

### Design Contracts & Review Notes (4)

| Tool                           | Purpose                                                                                              |
| :----------------------------- | :--------------------------------------------------------------------------------------------------- |
| `inquest_get_design_spec`      | Retrieve the bound `DesignSpec` contract for the target tab origin (or auto `:root` baseline mode).  |
| `inquest_set_design_spec`      | Bind, parse from `DESIGN.md`/CSS tokens, lock from current page, or clear the origin's `DesignSpec`. |
| `inquest_get_review_notes`     | List pinned Review Notes on the target tab route filtered by `open`, `resolved`, or `all`.           |
| `inquest_resolve_review_notes` | Mark one or more Review Notes as resolved or reopened with an optional resolution note.              |

### SEO & GEO Auditing (2)

| Tool                         | Purpose                                                                                                          |
| :--------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `inquest_run_seo_geo`        | Run deterministic SEO/GEO checks with optional anonymous same-origin probes, `auto`/`dev`/`prod` mode, and diff. |
| `inquest_get_seo_geo_report` | Retrieve the cached SEO/GEO report (and optional AI optimization advice) without re-running network probes.      |

## Packages & Plugin Layout

- **`@judexlabs/inquest-protocol`** (`packages/protocol`) — Zero-dependency TypeScript contracts, rule catalog, MCP wire frames, and pure Markdown/CSS agent formatters.
- **`@judexlabs/inquest-mcp`** (`packages/mcp`) — Local `stdio` MCP server with an auto-electing loopback WebSocket hub (`127.0.0.1`), 16 tools, and a DeepSeek Harness (`dsh`) bundle.
- **`plugins/inquest`** — Canonical `inquest` agent skill, concise `AGENTS.md` rule, and native manifests for Antigravity, Claude Code, and Codex.

## Security & Trust Model

- **Loopback-only transport:** `@judexlabs/inquest-mcp` binds strictly to `127.0.0.1`.
- **Zero-copy pairing with strict first-pair lock:** Creates `~/.inquest/mcp-bridge.json` (`0600` permissions inside `0700` `~/.inquest/`) on first boot. Use **Unpair** in the extension or `npx -y @judexlabs/inquest-mcp --reset-pairing` to switch browsers or Chrome profiles.
- **Origin authorization:** `localhost`, `127.0.0.1`, and `[::1]` origins are authorized automatically; non-local origins require explicit user opt-in inside the Inquest extension.
- **No secrets in config or source:** Never print, log, or commit the pairing token from `~/.inquest/mcp-bridge.json`.

## Development & Verification

Prerequisites: **Node.js `>=22.18.0`** and **`pnpm`**.

```bash
pnpm install
pnpm build    # Build protocol and mcp packages (run before pnpm test)
pnpm lint     # vp check --deny-warnings
pnpm test     # Verify built dist/cli.js and dist/dsh-skill.js contracts
```

## License

[MIT](./LICENSE) — Copyright (c) 2026 judexlabs.

---

<p align="center">
  <strong>Judex Labs Ecosystem:</strong>
  <a href="https://judexlabs.com">judexlabs.com</a> &#183;
  <a href="https://github.com/judexlabs/docket">docket</a> &#183;
  <a href="https://github.com/judexlabs/remand">remand</a> &#183;
  <a href="https://github.com/judexlabs/inquest-mcp">inquest-mcp</a> &#183;
  <a href="https://github.com/judexlabs/rubric">rubric</a> &#183;
  <a href="https://github.com/judexlabs/website">website</a>
</p>
