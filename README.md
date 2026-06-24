# Claude Budget Analyzer

Personal usage analytics and budget management dashboard for your Anthropic account. Built with Next.js 16, Tailwind CSS v4, and Recharts.

## Features

- **Spend over time** — stacked area chart by model (daily buckets)
- **Budget health** — 0–100 score, credit runway, 30-day projection
- **Usage by project** — cost breakdown per workspace/integration
- **Model efficiency table** — sortable by cost, tokens, cache hit rate
- **Scheduled tasks panel** — recurring usage with monthly cost estimates
- **Budget recommendations** — actionable savings tips (model substitution, caching, batching)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:

| Variable | Description |
|---|---|
| `ANTHROPIC_ADMIN_KEY` | Admin API key (`sk-ant-admin01-...`). Required for live data. [Create one here](https://console.anthropic.com/settings/admin-keys). Only available to **organization** accounts. |
| `NEXT_PUBLIC_USE_MOCK_DATA` | Set to `true` to use realistic mock data (default). |

> **Note:** If you have an individual Anthropic account (not an organization), the Admin API is not available. Run with `NEXT_PUBLIC_USE_MOCK_DATA=true`.

### 3. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Live data vs mock data

The app auto-falls back to mock data when:
- `NEXT_PUBLIC_USE_MOCK_DATA=true` is set, **or**
- `ANTHROPIC_ADMIN_KEY` is not present

The nav shows a grey "Mock data" badge when mock mode is active.

## API routes

| Route | Auth | Description |
|---|---|---|
| `GET /api/usage?days=30` | Internal (server-side only) | Fetches and aggregates usage records |

The `ANTHROPIC_ADMIN_KEY` is **never exposed to the browser** — all Anthropic API calls happen inside the Next.js API route.

## Deploy to Vercel

```bash
npx vercel --prod
```

Add `ANTHROPIC_ADMIN_KEY` as a Vercel environment variable in your project settings, or leave it unset to run in mock mode.

## Tech stack

- [Next.js 16](https://nextjs.org) — App Router, server-side API routes
- [Tailwind CSS v4](https://tailwindcss.com) — utility-first CSS
- [Recharts](https://recharts.org) — stacked area chart, horizontal bar chart
- [date-fns](https://date-fns.org) — date manipulation
- [Zod](https://zod.dev) — API response validation
