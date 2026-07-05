# Treasury KPI Dashboard

An AI-augmented treasury dashboard for multi-entity groups. Built in React, it consolidates monthly closing data from several subsidiaries into a single group view, flags data-quality gaps automatically, and generates plain-language risk/action insights per entity using an LLM.

> **Note:** This is a generalized, anonymized rebuild of a dashboard originally built for a real multi-subsidiary hospitality/tourism group. All company names, subsidiary names, bank names, and figures in this repo are illustrative placeholders — no proprietary or employer data is included.

## What it does

- **Consolidated + per-entity views** of cash position, facility utilization, and liquidity ratios across every subsidiary
- **Core treasury/FP&A KPIs**, each scored against configurable traffic-light thresholds:
  - DSO, DPO, DIO, Cash Conversion Cycle (CCC)
  - Net Operating Ratio (NOR), gross margin
  - Revenue vs. budget variance
  - 13-week rolling cash flow forecast
- **Automatic missing-data flags** (HIGH / MED / LOW severity) — e.g. no 13-week cash flow submitted, no AR aging schedule, no budget figures
- **AI insights panel** — click-to-generate risks, required actions, and positive signals per entity or for the consolidated group, powered by an LLM call

## Tech stack

- React (hooks-based, no external state library)
- [Recharts](https://recharts.org/) for cash trend and variance charts
- Any Claude/OpenAI-compatible chat completion endpoint for the insights panel

## Setup

```bash
npm install
npm run dev
```

To enable live AI insights, set your own API key as an environment variable and point `generateInsights()` in `src/TreasuryDashboard.jsx` at your provider's endpoint. Without a key, the panel falls back to static sample insights so the dashboard still runs out of the box.

## Adapting it to your own data

Replace the `sampleData` object in `src/TreasuryDashboard.jsx` with your own subsidiaries, following the same shape (cash balances, AR/AP, inventory, facility limits, budget figures). The KPI thresholds in `kpiThresholds` are tuned for hospitality/real estate; adjust them for your sector.

## License

MIT — use freely, adapt to your own reporting structure.
