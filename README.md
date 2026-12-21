# Judex Browser Extension MCP

Public protocol contracts, MCP server, and multi-harness agent plugin for connecting coding agents to live Chrome tabs via the **Judex** browser extension.

## What's Included

- **`@judexlabs/browser-extension-protocol`** (`packages/protocol`) — Zero-dependency TypeScript contracts, rule catalog, MCP wire frames, and pure Markdown/CSS agent formatters.
- **`@judexlabs/browser-extension-mcp`** (`packages/mcp`) — Local `stdio` MCP server with an auto-electing loopback WebSocket hub (`127.0.0.1`), 10 UI-audit tools, and a DeepSeek Harness (`dsh`) bundle.
- **`plugins/judex`** — Canonical `judex` agent skill, lightweight `AGENTS.md` rule, and native manifests for Antigravity, Claude Code, and Codex.

## Quick Start

See [`INSTALL.md`](./INSTALL.md) for the universal agent install prompt, per-harness install commands, and troubleshooting.

## Security Model

- `@judexlabs/browser-extension-mcp` binds strictly to loopback (`127.0.0.1`) and automatically creates `~/.judex/mcp-bridge.json` (`0600` permissions) on first boot for one-click pairing with a strict first-pair lock. Use **Unpair** in the extension or `npx -y @judexlabs/browser-extension-mcp --reset-pairing` to switch browsers or Chrome profiles.
- No plaintext pairing tokens belong in plugin configs, MCP client JSON, or repository files.
- `localhost`, `127.0.0.1`, and `[::1]` origins are authorized automatically; non-local origins require explicit user opt-in in the Judex extension.

## Development

Prerequisites: **Node.js `>=22.18.0`** and **pnpm**.

```bash
pnpm install
pnpm build
pnpm lint
pnpm test
```

Run `pnpm build` before `pnpm test` because package tests verify built outputs (`dist/dsh-skill.js` and `dist/cli.js`).

## License

[MIT](./LICENSE) — Copyright (c) 2026 judexlabs.
