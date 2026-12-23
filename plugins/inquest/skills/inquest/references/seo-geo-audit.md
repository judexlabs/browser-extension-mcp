# SEO / GEO Audit Loop

Use this workflow to audit search and generative-engine visibility on a live Chrome tab, fix prioritized issues with source hints, verify diffs, and run pre-launch production simulations.

## 1. Run the Deterministic Audit

- Call `inquest_run_seo_geo` on the target tab:
  - `environmentMode`: `'auto'` (default), `'dev'`, or `'prod'`. Under `'auto'`, `localhost` / loopback origins resolve to `'dev'` so production-only gaps (missing `sitemap.xml`, `robots.txt`, `llms.txt`, or production canonical origins) do not flood local iteration with false failures.
  - `includeNetworkProbes`: defaults to `true`. Set `false` to skip same-origin anonymous fetches (raw HTML SSR check, `/robots.txt`, sitemap, `/llms.txt`, `/llms-full.txt`).
  - `resetBaseline`: defaults to `false`. Set `true` to discard the current environment slot's baseline and start fresh.
  - `includeSourceHints`: optional; omitted defaults to attaching component/file hints on local dev origins.
  - `format`: `'both'` (default), `'markdown'`, or `'json'`.
- For fast cached reads without re-running probes, call `inquest_get_seo_geo_report({ includeAiAdvice: true, format: 'both' })` (or check the compact `SEO/GEO` summary line in `inquest_get_page_state`).

## 2. Triage by Priority & Source Hints

Review the dual scorecard (`SEO` 0–100 and `GEO` 0–100, plus any applied hard caps) across 5 dimensions: crawlability, AI access, metadata, structured data, and content.

1. Fix **`P0`** failures first (indexability blockers, empty SSR shell, blocked search/citation crawlers, missing/broken metadata), then **`P1`** and **`P2`** improvements.
2. Inspect `sourceHint` entries attached to DOM-linked checks (heading hierarchy, JSON-LD blocks, media/links, extractability) to jump directly to the owning component or template.
3. Review the SSR vs Rendered DOM section, crawler access matrix (distinguishing search/citation bots from training bots), discovery files (including SPA HTML 200 fallback warnings), and any optional AI advice returned from the extension if already generated.

## 3. Re-Run & Verify Diff

1. After editing source code and waiting for HMR or rebuild, call `inquest_run_seo_geo` again with the same `environmentMode`.
2. Check the `Diff` section (`seoScoreDelta`, `geoScoreDelta`, `fixed`, `persisted`, `regressed`, and `networkProbesChanged`).
3. Keep `includeNetworkProbes: true` when verifying crawl/SSR/discovery fixes; skipped checks are excluded from diff comparisons so disabling probes never marks an issue as fixed.

## 4. Pre-Launch Production Simulation

Before shipping, run:

```json
{ "environmentMode": "prod", "includeNetworkProbes": true }
```

Baselines are isolated per resolved environment (`dev` vs `prod`), so a `'prod'` pre-launch check surfaces missing canonicals, `robots.txt`, sitemaps, `llms.txt`, and `noindex` blockers without overwriting your `'dev'` baseline.

## Compatibility Note

If a connected Inquest Chrome extension is an older release (`0.2.0`) and returns `Unknown MCP method: run_seo_geo` or reports that `seo-geo` is not supported, upgrade and reload the Inquest Chrome extension to `0.3.0+` to match `@judexlabs/inquest-mcp`.
