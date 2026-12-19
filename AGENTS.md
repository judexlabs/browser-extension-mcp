# AGENTS.md — Browser Extension MCP

## Visibility & License

`judexlabs/browser-extension-mcp` is a **PUBLIC, MIT-licensed** repository. All source files, comments, test fixtures, commit messages, and pull requests are publicly visible.

## Repository Scope

- `packages/protocol` (`@judexlabs/browser-extension-protocol`) — zero-dependency TypeScript contracts, rule catalog, MCP wire frames, and pure Markdown/CSS formatters.
- `packages/mcp` (`@judexlabs/browser-extension-mcp`) — local `stdio` MCP server, loopback WebSocket hub (`127.0.0.1`), CLI (`judex-mcp`), and DeepSeek Harness (`dsh`) bundle.
- `plugins/judex` — user-facing agent skill, multi-harness manifests, and plugin rules.
  - Note: `plugins/judex/rules/AGENTS.md` is the **end-user plugin rule** distributed with the plugin, not this repository's contributor guide.

## Public Hygiene & Security Boundaries

- **Strictly self-contained:** never add relative paths, workspace overrides, imports, or references to sibling directories or unpublished private packages.
- **No proprietary or internal artifacts:** never add closed-source extension/engine implementations, internal design specs, plans, roadmaps, private datasets, or temporary agent scratch files.
- **No secrets or machine paths:** never commit pairing tokens, `~/.judex/mcp-bridge.json`, `.env` files (other than `.env.example`), API keys, or local absolute filesystem paths (e.g., `/Users/<user>/...`, `/home/<user>/...`).
- **Pre-commit / pre-push review:** inspect `git status` and `git diff` (including commit messages and test fixtures) before committing, pushing, or publishing to npm.

## Development & Verification

Prerequisites: Node.js `>=22.18.0` and `pnpm`.

```bash
pnpm install
pnpm build
pnpm lint
pnpm test
```

- Always run `pnpm build` before `pnpm test` because package tests verify built outputs (`dist/cli.js` and `dist/dsh-skill.js`).
- `pnpm lint` runs `vp check --deny-warnings`; keep formatting clean with `pnpm format` (`vp fmt`).
