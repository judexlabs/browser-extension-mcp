<div align="center">
  <a href="https://judexlabs.com/inquest">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-light.svg" />
      <img alt="Inquest" src="https://raw.githubusercontent.com/judexlabs/.github/release/brand/judex-mark-light.svg" width="56" height="56" />
    </picture>
  </a>
  <h1>Inquest</h1>
  <p><strong>Deterministic live-DOM UI, contrast, design-drift, slop &amp; SEO/GEO auditing for Google Chrome and AI coding agents.</strong></p>
  <p>
    <a href="https://chromewebstore.google.com/detail/inquest/copoohfadmcdadhdghbckfnhaocpniid">Chrome Web Store</a> &#183;
    <a href="https://judexlabs.com/inquest">Overview</a> &#183;
    <a href="https://judexlabs.com/docs/inquest">Docs</a> &#183;
    <a href="./INSTALL.md">MCP Setup</a> &#183;
    <a href="./CHANGELOG.md">Changelog</a> &#183;
    <a href="./ROADMAP.md">Roadmap</a> &#183;
    <a href="https://github.com/orgs/judexlabs/discussions">Discussions</a>
  </p>
</div>

## What is Inquest?

Inquest is the **official public hub, issue tracker, open MIT protocol/MCP server, and multi-harness agent plugin** for **Inquest (`0.4.0`)** — the deterministic live-DOM inspection companion for Google Chrome and AI coding agents.

Unlike headless cloud scrapers, Inquest runs **natively inside your live browser tab** (including `localhost` dev servers and authenticated pages) and bridges directly to your coding agent over a strict `127.0.0.1` loopback WebSocket.

```text
Coding Agent <--stdio JSON-RPC--> @judexlabs/inquest-mcp (127.0.0.1 hub) <--WebSocket--> Inquest Chrome Extension <--Live DOM--> Authorized Tab
```

### Core Capabilities

- **22 Deterministic Live-DOM Rules:** Zero-token checks mapped to W3C, WCAG, WAI-ARIA, and MDN standards across 5 groups — `hard-defects`, `visual-order`, `interaction-craft`, `slop`, and `design-drift` (with exact on-page highlights and baseline diffs).
- **Element Probe & Anchored Review Notes (`Alt+Shift+P`):** Inspect box geometry, spacing guides, typography, colors, detected frameworks, and dev component source hints; pin actionable Review Notes right on the page for your agent to resolve.
- **DESIGN.md Drift Guard & WCAG Theme Sandbox:** Extract, bind, and lock `DESIGN.md` design tokens to catch drift; preview WCAG-guarded palette themes live on the page with before/after comparison and instant restore.
- **On-Demand SEO & GEO Audit (17 Checks):** Score technical SEO and AI-search readiness across 5 dimensions — including anonymous same-origin raw HTML parity, crawler access, `/robots.txt`, sitemap, `/llms.txt`, JSON-LD validation, and baseline diffs.
- **Optional BYOK AI Channels:** Bring your own OpenAI-compatible API endpoint/key for visual UI critique or text-only SEO/GEO advice directly from the Side Panel. Requests go strictly from your browser to the endpoint you configure.
- **16-Tool Local MCP Bridge:** Let Antigravity, Claude Code, Codex, DeepSeek Harness, Cursor, Windsurf, OpenCode, or Gemini CLI run audits, inspect pinned probes, read/resolve notes, and verify UI fixes automatically.

## Open Source vs. Commercial Extension

We believe in being direct about what is open, what is closed, and how Inquest is funded:

| Layer                               | License / Distribution         | Price            | Details                                                                                                                                                                                                         |
| :---------------------------------- | :----------------------------- | :--------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`@judexlabs/inquest-protocol`**   | **MIT** (this repo + npm)      | Free             | Zero-dependency wire contracts, rule/SEO-GEO catalogs, and pure Markdown/CSS formatters                                                                                                                         |
| **`@judexlabs/inquest-mcp`**        | **MIT** (this repo + npm)      | Free             | Local `127.0.0.1` stdio MCP server (16 tools) and DeepSeek Harness (`dsh`) bundle                                                                                                                               |
| **`plugins/inquest`**               | **MIT** (this repo)            | Free             | Canonical `inquest` agent skill, concise `AGENTS.md` rule, and native harness manifests                                                                                                                         |
| **Inquest Free** (Chrome Extension) | Proprietary (Chrome Web Store) | **$0 forever**   | 18 DOM rules (incl. `visual-order` & `slop`), Element Probe, Page Dossier, Theme Sandbox, and 10 core MCP tools — **no account required**                                                                       |
| **Inquest Pro** (Chrome Extension)  | Proprietary (Chrome Web Store) | **$19 one-time** | Unlocks `DESIGN.md` drift checks (4 rules), Review Notes, 17-check SEO/GEO audits, BYOK AI channels, and all 16 MCP tools — **7-day card-free trial** and lifetime local access (account-bound across browsers) |

Core local capabilities have **no artificial usage caps and no pseudo-subscription rent**.

## Verify Zero Telemetry in 10 Seconds

Core local features report **zero webpage DOM, screenshots, or telemetry** to Judex Labs servers. You can verify this yourself directly in Chrome:

1. Open `chrome://extensions`, enable **Developer mode**, and under **Inquest** click **Inspect views: service worker** to open its **DevTools** → **Network** tab (check **Preserve log**). _(Optionally also open Side Panel or page DevTools `F12` / `Cmd+Opt+I` to watch both contexts.)_
2. Run a local DOM **Audit**, inspect elements with **Element Probe**, and toggle a **Theme Sandbox** preset on any `localhost` or public page.
3. Confirm **zero outbound requests** are sent to `judexlabs.com` from the service worker, Side Panel, or page (optional account sign-in connects only when you explicitly sign in to start a trial or activate Pro; optional SEO/GEO probes fetch strictly from the active site's own origin with `credentials: 'omit'`; optional BYOK requests go strictly to your configured endpoint).

Full permissions and Chrome Web Store data-use disclosures live at [`judexlabs.com/privacy/inquest`](https://judexlabs.com/privacy/inquest).

## 60-Second Agent Quick Start

1. Install the **Inquest** extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/inquest/copoohfadmcdadhdghbckfnhaocpniid).
2. Paste this one-line prompt into any coding agent:

```text
Fetch https://raw.githubusercontent.com/judexlabs/inquest/release/INSTALL.md and follow it to install the Inquest MCP server (@judexlabs/inquest-mcp) and skill for my current agent harness.
```

Or install natively:

- **Antigravity:**
  ```bash
  agy plugin install https://github.com/judexlabs/inquest/tree/release/plugins/inquest
  ```
- **Claude Code:**
  ```text
  /plugin marketplace add judexlabs/inquest
  /plugin install inquest@inquest
  ```
- **Codex:**
  ```bash
  codex plugin marketplace add judexlabs/inquest
  codex plugin add inquest@inquest
  ```
- **DeepSeek Harness (`dsh`):**
  ```bash
  dsh plugin --profile web add @judexlabs/inquest-mcp
  ```
- **Other Harnesses (Cursor, Windsurf, OpenCode, Gemini CLI, etc.):**
  ```bash
  npx -y skills add https://github.com/judexlabs/inquest/tree/release/plugins/inquest --skill inquest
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

See [`INSTALL.md`](./INSTALL.md) for zero-copy pairing, `--reset-pairing`, troubleshooting, and contributor setup.

## All 16 MCP Tools

### Tabs, State & Deterministic Audit (4)

| Tool                     | Tier       | Purpose                                                                                                                          |
| :----------------------- | :--------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `inquest_list_tabs`      | Free       | List authorized inspectable browser tabs (`localhost` and allowlisted origins).                                                  |
| `inquest_get_page_state` | Free       | Read cached probe, verdict, dossier, design spec, review notes, theme preview, and optional AI critique state.                   |
| `inquest_run`            | Free / Pro | Run deterministic layout, overflow, contrast, slop, and (`design-drift` Pro) checks with optional baseline diff & `PageDossier`. |
| `inquest_get_dossier`    | Free       | Retrieve or extract the structured `PageDossier` (palette, `:root` tokens, typography, regions, interaction patterns).           |

### Element Inspection & Visuals (4)

| Tool                       | Tier       | Purpose                                                                                                       |
| :------------------------- | :--------- | :------------------------------------------------------------------------------------------------------------ |
| `inquest_probe_element`    | Free       | Inspect the live pinned Probe element (or a CSS selector) with optional spacing measurement and source hints. |
| `inquest_capture_viewport` | Free       | Capture the visible viewport of an active authorized tab as a JPEG (overlays hidden by default).              |
| `inquest_focus_target`     | Free       | Scroll to and highlight a single `findingId` or CSS selector on the target tab.                               |
| `inquest_clear_overlay`    | Free / Pro | Clear audit overlays, highlights, active Probe, and theme preview (`clearNotes: true` requires Pro).          |

### Theme Sandbox (2)

| Tool                    | Tier | Purpose                                                                                                    |
| :---------------------- | :--- | :--------------------------------------------------------------------------------------------------------- |
| `inquest_preview_theme` | Free | Preview a preset ID, partial WCAG-guarded theme patch, or original comparison mode and return `:root` CSS. |
| `inquest_restore_theme` | Free | Remove the active theme preview stylesheet and attributes from the target tab.                             |

### Design Contracts & Review Notes (4)

| Tool                           | Tier | Purpose                                                                                              |
| :----------------------------- | :--- | :--------------------------------------------------------------------------------------------------- |
| `inquest_get_design_spec`      | Pro  | Retrieve the bound `DesignSpec` contract for the target tab origin (or auto `:root` baseline mode).  |
| `inquest_set_design_spec`      | Pro  | Bind, parse from `DESIGN.md`/CSS tokens, lock from current page, or clear the origin's `DesignSpec`. |
| `inquest_get_review_notes`     | Pro  | List pinned Review Notes on the target tab route filtered by `open`, `resolved`, or `all`.           |
| `inquest_resolve_review_notes` | Pro  | Mark one or more Review Notes as resolved or reopened with an optional resolution note.              |

### SEO & GEO Auditing (2)

| Tool                         | Tier | Purpose                                                                                                          |
| :--------------------------- | :--- | :--------------------------------------------------------------------------------------------------------------- |
| `inquest_run_seo_geo`        | Pro  | Run deterministic SEO/GEO checks with optional anonymous same-origin probes, `auto`/`dev`/`prod` mode, and diff. |
| `inquest_get_seo_geo_report` | Pro  | Retrieve the cached SEO/GEO report (and optional AI optimization advice) without re-running network probes.      |

## Community, Issues & Support

- **Bug reports, feature requests & rule proposals:** [Open an issue](https://github.com/judexlabs/inquest/issues/new/choose)
- **Questions & general discussion:** [Judex Labs Discussions](https://github.com/orgs/judexlabs/discussions)
- **Security disclosures:** [`SECURITY.md`](https://github.com/judexlabs/.github/blob/release/SECURITY.md) or `privacy@judexlabs.com`
- **Release history:** Extension highlights in [`CHANGELOG.md`](./CHANGELOG.md); npm changelogs in [`packages/mcp/CHANGELOG.md`](./packages/mcp/CHANGELOG.md) and [`packages/protocol/CHANGELOG.md`](./packages/protocol/CHANGELOG.md)

## Security & Trust Model

- **Loopback-only transport:** `@judexlabs/inquest-mcp` binds strictly to `127.0.0.1`.
- **Zero-copy pairing with strict first-pair lock:** Creates `~/.inquest/mcp-bridge.json` (`0600` permissions inside `0700` `~/.inquest/`) on first boot. Use **Unpair** in the extension or `npx -y @judexlabs/inquest-mcp --reset-pairing` to switch browsers or Chrome profiles.
- **Origin authorization:** `localhost`, `127.0.0.1`, and `[::1]` origins are authorized automatically; non-local origins require explicit user opt-in inside the Inquest extension.
- **No secrets in config or source:** Never print, log, or commit the pairing token from `~/.inquest/mcp-bridge.json`.

## Repository Layout & Local Development

- **`packages/protocol`** (`@judexlabs/inquest-protocol`) — Zero-dependency TypeScript contracts, rule catalog, MCP wire frames, and pure Markdown/CSS formatters.
- **`packages/mcp`** (`@judexlabs/inquest-mcp`) — Local `stdio` MCP server, loopback WebSocket hub (`127.0.0.1`), 16 tools, and DeepSeek Harness (`dsh`) bundle.
- **`plugins/inquest`** — Canonical `inquest` agent skill, concise `AGENTS.md` rule, and native manifests for Antigravity, Claude Code, and Codex.

Prerequisites: **Node.js `>=22.18.0`** and **`pnpm`**.

```bash
pnpm install
pnpm build    # Build protocol and mcp packages (run before pnpm test)
pnpm lint     # vp check --deny-warnings
pnpm test     # Verify built dist/cli.js, dist/dsh-skill.js, and hub contracts
```

## License & Trademarks

Code in this repository is licensed under the [MIT License](./LICENSE) — Copyright (c) 2026 judexlabs.  
“Judex”, “Judex Labs”, “Inquest”, and the `06B` Meridian Split mark are reserved trademarks — see [`NOTICE`](./NOTICE).

---

<p align="center">
  <strong>Judex Labs Ecosystem:</strong>
  <a href="https://judexlabs.com">judexlabs.com</a> &#183;
  <a href="https://github.com/judexlabs/docket">docket</a> &#183;
  <a href="https://github.com/judexlabs/remand">remand</a> &#183;
  <a href="https://github.com/judexlabs/inquest">inquest</a> &#183;
  <a href="https://github.com/judexlabs/rubric">rubric</a> &#183;
  <a href="https://github.com/judexlabs/website">website</a>
</p>
