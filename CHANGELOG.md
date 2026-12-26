# Inquest Extension Changelog (Public Highlights)

User-facing release highlights for the **Inquest** Google Chrome extension distributed via the [Chrome Web Store](https://chromewebstore.google.com/detail/inquest/copoohfadmcdadhdghbckfnhaocpniid).

For the open-source npm package changelogs in this repository, see:

- [`packages/mcp/CHANGELOG.md`](./packages/mcp/CHANGELOG.md) (`@judexlabs/inquest-mcp`)
- [`packages/protocol/CHANGELOG.md`](./packages/protocol/CHANGELOG.md) (`@judexlabs/inquest-protocol`)

## [0.4.0] - 2026-12-25

- **Inquest Pro & 7-day card-free trial:** Launched optional Inquest Pro (`$19` one-time lifetime local access, account-bound across browsers) with a 7-day card-free trial.
- **Free Core forever:** Kept 18 deterministic DOM rules (including `visual-order` and `slop`), Element Probe, Page Dossier, Theme Sandbox, and 10 core MCP tools permanently free with zero account requirement.
- **Pro workflow suite:** Included `DESIGN.md` drift checks (4 rules), anchored Review Notes, 17-check SEO/GEO audits, BYOK AI channels, and all 16 MCP tools in Pro and Trial.
- **Updated Chrome Web Store listing:** Refreshed bilingual (`en` + `zh-CN`) store screenshots, promo tiles, and clear optional account/license privacy disclosures.

## [0.3.0] - 2026-12-23

- **On-demand SEO & GEO audit:** Added 5-dimension, 17-check technical SEO and AI-search readiness auditing with a dedicated Side Panel **SEO** tab, dual scorecards, and baseline diffs.
- **Anonymous same-origin probes:** Fetches raw HTML, `/robots.txt`, sitemap, `/llms.txt`, and `/llms-full.txt` strictly from the active site's own origin with `credentials: 'omit'`.
- **Text-only BYOK AI SEO/GEO advice:** Added optional structured semantic optimization suggestions sent directly to your configured OpenAI-compatible endpoint.
- **Expanded MCP workflow:** Added `inquest_run_seo_geo` and `inquest_get_seo_geo_report` (bringing the bridge to 16 tools).

## [0.2.0] - 2026-12-22

- **Rebranded to Inquest:** Unified product identity, Side Panel workspace, and `06B` Meridian Split mark across Chrome and Agent tooling.
- **22 deterministic rules:** Added `design-drift` and anti-slop rule groups with baseline diffs and open Shadow DOM support.
- **DESIGN.md & Review Notes:** Added design-token extraction/locking, in-page anchored Review Notes, and dev component source hints.
- **Protocol v2 one-click pairing:** Zero-copy loopback pairing between the Chrome extension and `@judexlabs/inquest-mcp` with strict first-pair lock.

## [0.1.0] - 2026-12-20

- **Initial Chrome MV3 release:** Launched deterministic live-DOM audits, Element Probe (`Alt+Shift+P`), WCAG-guarded Theme Sandbox, optional BYOK AI visual critique, bilingual English/Simplified Chinese UI, and initial local loopback MCP bridge.
