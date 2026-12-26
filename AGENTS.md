# AGENTS.md — Inquest

## Visibility & License

`judexlabs/inquest` is a **PUBLIC, MIT-licensed** repository serving as Inquest's official flagship hub, open transparent MCP relay implementation, and multi-harness agent plugin. All source files, comments, test fixtures, commit messages, and pull requests are publicly visible.

## Repository Scope

- `packages/mcp` (`@judexlabs/inquest-mcp`) — domain-agnostic local `stdio` MCP relay server (Protocol v3 standard MCP JSON-RPC 2.0, requiring Chrome extension `0.5.0+`), loopback WebSocket hub (`127.0.0.1:17395`), CLI (`inquest-mcp`), and DeepSeek Harness (`dsh`) bundle.
- `plugins/inquest` — user-facing agent skill, multi-harness manifests, and plugin rules.
  - Note: `plugins/inquest/rules/AGENTS.md` is the **end-user plugin rule** distributed with the plugin, not this repository's contributor guide.

## Public Hygiene & Security Boundaries

- **Strictly self-contained:** never add relative paths, workspace overrides, imports, or references to sibling directories or unpublished private packages.
- **No proprietary or internal artifacts:** never add closed-source extension/engine implementations, internal design specs, plans, roadmaps, private datasets, or temporary agent scratch files.
- **No secrets or machine paths:** never commit pairing tokens, `~/.inquest/mcp-bridge.json`, `~/.inquest/tools-cache.json`, `.env` files (other than `.env.example`), API keys, or local absolute filesystem paths (e.g., `/Users/<user>/...`, `/home/<user>/...`).
- **Pre-commit / pre-push review:** inspect `git status` and `git diff` (including commit messages and test fixtures) before committing, pushing, or publishing to npm.

## Development & Verification

Prerequisites: Node.js `>=22.18.0` and `pnpm`.

```bash
pnpm install
pnpm build
pnpm lint
pnpm test
```

- Always run `pnpm build` before `pnpm test` because package tests verify built outputs (`dist/cli.js`, `dist/dsh-skill.js`, and `dist/bootstrap-tools.json`).
- `pnpm lint` runs `vp check --deny-warnings` using `@judexlabs/remand-lint` and `vite-plus` rules; keep formatting clean with `pnpm format` (`vp fmt`).
- `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix` on staged `*.{ts,tsx,js,jsx,mjs,json}` files); enable hooks locally with `pnpm exec vp hooks enable`.

### Release & Changelog

The repository publishes a single npm package target (`mcp`, tagged `@judexlabs/inquest-mcp@<semver>`) using `tools/release` (`judex-release`) and `git-cliff` (`cliff.toml`):

```bash
pnpm release mcp --dry-run
pnpm release mcp [patch|minor|major|prepatch|preminor|premajor|<semver>] [--preid <id>]
```

- Releasing updates `packages/mcp/CHANGELOG.md`, `packages/mcp/package.json`, and the four plugin/marketplace manifests, runs verification, commits, and creates an annotated tag without pushing.
- Use `--allow-empty --note "<reason>"` only when a release has no visible Conventional Commits.
- Pushing tags (`git push origin release --follow-tags`) triggers `.github/workflows/release.yml`, which verifies tag/manifest/changelog consistency, idempotently publishes `@judexlabs/inquest-mcp` to npm via Trusted Publishing (OIDC, no long-lived `NPM_TOKEN`), creates or updates the GitHub Release from `packages/mcp/CHANGELOG.md`, and uploads `docs-manifest.json`.

### Website & Documentation Sync

- The npm package version (`@judexlabs/inquest-mcp`) is fetched dynamically by `https://judexlabs.com/api/versions`.
- Whenever changing relay protocol constants, bootstrap tools, `INSTALL.md` harness commands, or plugin docs, update `src/data/upstream/inquest-mcp.json` and `src/content/docs/{en,zh-cn}/inquest/` in `https://github.com/judexlabs/website` and verify with `pnpm build && pnpm check && pnpm test`.
