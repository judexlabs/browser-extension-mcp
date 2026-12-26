# AGENTS.md — Inquest

## Visibility & License

`judexlabs/inquest` is a **PUBLIC, MIT-licensed** repository serving as Inquest's official flagship hub, open protocol/MCP implementation, and multi-harness agent plugin. All source files, comments, test fixtures, commit messages, and pull requests are publicly visible.

## Repository Scope

- `packages/protocol` (`@judexlabs/inquest-protocol`) — zero-dependency TypeScript contracts, rule catalog, MCP wire frames, and pure Markdown/CSS formatters.
- `packages/mcp` (`@judexlabs/inquest-mcp`) — local `stdio` MCP server, loopback WebSocket hub (`127.0.0.1`), CLI (`inquest-mcp`), and DeepSeek Harness (`dsh`) bundle.
- `plugins/inquest` — user-facing agent skill, multi-harness manifests, and plugin rules.
  - Note: `plugins/inquest/rules/AGENTS.md` is the **end-user plugin rule** distributed with the plugin, not this repository's contributor guide.

## Public Hygiene & Security Boundaries

- **Strictly self-contained:** never add relative paths, workspace overrides, imports, or references to sibling directories or unpublished private packages.
- **No proprietary or internal artifacts:** never add closed-source extension/engine implementations, internal design specs, plans, roadmaps, private datasets, or temporary agent scratch files.
- **No secrets or machine paths:** never commit pairing tokens, `~/.inquest/mcp-bridge.json`, `.env` files (other than `.env.example`), API keys, or local absolute filesystem paths (e.g., `/Users/<user>/...`, `/home/<user>/...`).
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
- `pnpm lint` runs `vp check --deny-warnings` using `@judexlabs/remand-lint` and `vite-plus` rules; keep formatting clean with `pnpm format` (`vp fmt`).
- `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix` on staged `*.{ts,tsx,js,jsx,mjs,json}` files); enable hooks locally with `pnpm exec vp hooks enable`.

### Release & Changelog

Packages are versioned and tagged independently (`<package-name>@<semver>`) using `tools/release` (`judex-release`) and `git-cliff` (`cliff.toml`):

```bash
pnpm release protocol --dry-run
pnpm release mcp --dry-run
pnpm release protocol [--with-mcp] [patch|minor|major|prepatch|preminor|premajor|<semver>] [--preid <id>]
pnpm release mcp [patch|minor|major|prepatch|preminor|premajor|<semver>] [--preid <id>]
```

- Releasing updates the target package's `CHANGELOG.md` and `package.json` (plus the four plugin/marketplace manifests when releasing `mcp`), runs verification, commits, and creates an annotated tag without pushing.
- Use `--allow-empty --note "<reason>"` only when a release has no visible Conventional Commits.
- Pushing tags (`git push origin release --follow-tags`) triggers `.github/workflows/release.yml`, which verifies tag/manifest/changelog consistency, idempotently publishes to npm via Trusted Publishing (OIDC, no long-lived `NPM_TOKEN`), and creates or updates the GitHub Release from `CHANGELOG.md`.
- **First-time `0.1.0` OIDC bootstrap** (npm only allows Trusted Publisher setup for existing packages):
  1. Run `pnpm release protocol 0.1.0` and `pnpm release mcp 0.1.0`.
  2. Publish both packages once locally:
     - `pnpm --filter @judexlabs/inquest-protocol publish --access public`
     - `pnpm --filter @judexlabs/inquest-mcp publish --access public`
  3. On npmjs.com, configure a Trusted Publisher on each package (`GitHub Actions`, owner `judexlabs`, repository `inquest`, workflow `release.yml`, blank environment).
  4. Run `git push origin release --follow-tags`; `release.yml` skips the already-published `0.1.0` versions and creates both GitHub Releases.

### Website & Documentation Sync

- npm package versions (`@judexlabs/inquest-mcp`, `@judexlabs/inquest-protocol`) are fetched dynamically by `https://judexlabs.com/api/versions`.
- Whenever changing rules, SEO/GEO checks, MCP tools, error codes, protocol exports, or `INSTALL.md` harness commands, update `src/data/upstream/inquest-mcp.json` and `src/content/docs/{en,zh-cn}/inquest/` in `https://github.com/judexlabs/website` and verify with `pnpm build && pnpm check && pnpm test`.
