# Inquest Public Roadmap

High-level milestones for **Inquest** (Chrome extension + MIT MCP bridge & agent plugin). Priorities evolve based on community feedback in [Issues](https://github.com/judexlabs/inquest/issues) and [Judex Labs Discussions](https://github.com/orgs/judexlabs/discussions).

## Shipped (`0.4.0`)

- 22 deterministic live-DOM audit rules across 5 groups (`hard-defects`, `visual-order`, `interaction-craft`, `slop`, `design-drift`).
- Element Probe (`Alt+Shift+P`) with box geometry, spacing guides, CSSOM details, framework detection, and component source hints.
- Reversible WCAG-guarded Theme Sandbox with 5 presets and `:root` CSS export.
- `DESIGN.md` extraction, locking, and drift guarding, plus in-page anchored Review Notes.
- On-demand SEO & GEO audit (5 dimensions, 17 deterministic checks, anonymous same-origin probes, baseline diffs).
- Optional BYOK AI visual critique and text-only SEO/GEO suggestions.
- Zero-copy `127.0.0.1` loopback MCP bridge (Protocol v2, 16 tools) with native Antigravity, Claude Code, Codex, and DeepSeek Harness installs.
- Honest Free Core forever (no account required) and optional **Inquest Pro** (`$19` one-time lifetime local license with a 7-day card-free trial).

## Next

- **Least-privilege Chrome permissions:** Narrow install-time host permissions to `localhost` defaults with on-demand `optional_host_permissions` for external origins and custom BYOK endpoints, eliminating scary all-sites install prompts.
- **Slimmer MCP protocol boundary:** Decouple extension-internal UI types from `@judexlabs/inquest-protocol` so the public bridge package stays minimal, stable, and low-churn.
- **Richer community rule feedback:** Iterate on false-positive reduction, framework source-hint accuracy, and W3C/WCAG rule requests raised in this tracker.

## Exploring (Optional Future)

- **Optional Cloud Judge:** Server-hosted adversarial aesthetic and UX critique compatible with `localhost` snapshot uploads (strictly optional; local auditing always stays offline).
- **External live SEO/GEO monitoring & team CI gates:** Scheduled post-launch crawler verification, AI citation checks, and PR regression baselines.

---

Core local audits remain free forever with zero telemetry and no artificial usage limits.
