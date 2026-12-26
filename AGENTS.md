# AGENTS.md — Inquest

## Visibility & License

`judexlabs/inquest` is a **PUBLIC** repository with `MIT`-licensed code, tooling, and site source (`LICENSE`), `CC BY 4.0` documentation prose under `apps/site/src/content/docs/**` (`LICENSE-DOCS`), and reserved trademarks, brand assets, and bundled `SIL OFL-1.1` fonts (`NOTICE`). It serves as Inquest's official flagship hub, open transparent MCP relay implementation, multi-harness agent plugin, and product documentation site. All source files, comments, test fixtures, commit messages, and pull requests are publicly visible.

## Repository Scope

- `packages/mcp` (`@judexlabs/inquest-mcp`) — domain-agnostic local `stdio` MCP relay server (Protocol v3 standard MCP JSON-RPC 2.0, requiring Chrome extension `0.5.0+`), loopback WebSocket hub (`127.0.0.1:17395`), CLI (`inquest-mcp`), and DeepSeek Harness (`dsh`) bundle.
- `plugins/inquest` — user-facing agent skill, multi-harness manifests, and plugin rules.
  - Note: `plugins/inquest/rules/AGENTS.md` is the **end-user plugin rule** distributed with the plugin, not this repository's contributor guide.
- `apps/site` (`@judexlabs/inquest-site`) — private (unpublished npm workspace) bilingual product and docs site deployed to `inquest.judexlabs.com` (Cloudflare Worker `judexlabs-inquest`).
  - Dual licensing: bilingual documentation prose under `apps/site/src/content/docs/**` is licensed under **CC BY 4.0** (see `LICENSE-DOCS`); code, tooling, and site source remain **MIT** (see `LICENSE`). Trademarks, brand assets, and bundled `SIL OFL-1.1` self-hosted fonts are documented in `NOTICE`.

## Public Hygiene & Security Boundaries

- **Strictly self-contained:** never add relative `file:../` imports, workspace overrides pointing outside this repo, or references to sibling directories or unpublished private packages.
- **No proprietary or internal artifacts:** never add closed-source extension/engine implementations, internal identifiers, internal design specs, plans, roadmaps, private datasets, or temporary agent scratch files.
- **README links:** keep `README.md` homepage links unchanged until the `inquest.judexlabs.com` cutover (`packages/mcp/src/plugin-manifests.test.ts` pins the current links).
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
- `pnpm-workspace.yaml` pins `overrides: { rolldown: 1.5.1 }` until `vite-plus` bundles `rolldown@1.6+`.
- `.vite-hooks/pre-commit` runs `vp staged` (`vp check --fix` on staged `*.{ts,tsx,js,jsx,mjs,json}` files); enable hooks locally with `pnpm exec vp hooks enable`.

### Site Development & Deployment (`apps/site`)

```bash
pnpm site:dev      # Start local dev server (vp -C apps/site dev)
pnpm site:build    # Build site, static endpoints (llms/sitemap), and Pagefind index
pnpm site:check    # Lint, format, and typecheck apps/site (vp -C apps/site check --deny-warnings)
pnpm site:test     # Run site unit and built-artifact contract tests (run pnpm site:build first)
pnpm site:preview  # Preview built Worker locally with Wrangler
```

- **Cloudflare Workers Git Build settings:**
  - Root directory: `/`
  - Build command: `pnpm site:build`
  - Deploy command: `pnpm --filter @judexlabs/inquest-site exec wrangler deploy`
  - Custom domain: `inquest.judexlabs.com` (Worker `judexlabs-inquest`)
  - Watch paths: `apps/site/*`, `packages/mcp/package.json`, `packages/mcp/src/*`, `pnpm-lock.yaml`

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
