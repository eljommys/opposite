# opposite

Personal patrimony dashboard. Single-user. Tracks holdings (crypto, metals, equity, cash), pulls live prices from public APIs, runs daily AI risk assessments via Claude, and surfaces rebalance alerts when assets drift outside their target band.

Not a product. A panel built for one user.

## Stack

- **Web** — Next.js 15 (App Router) + Tailwind v4 + TypeScript
- **Worker** — Node 22, `node-cron`, in-process job scheduler
- **DB** — PostgreSQL via Prisma 5
- **AI** — Anthropic SDK, model `claude-opus-4-7`, prompt caching on system + profile
- **Prices** —
  - Crypto: Coinbase public spot endpoint (no key)
  - Metals: metals.dev (free tier key)
  - Equity / indices / FX: Yahoo Finance via `yahoo-finance2`
- **News** — RSS feeds parsed server-side (CoinDesk, Bloomberg, Reuters, Mining.com, Kitco, etc.)
- **Auth** — NextAuth Credentials, single user from env, bcrypt hash
- **Deploy** — Railway, two services from one repo (`Dockerfile.web`, `Dockerfile.worker`)

## Layout

```
opposite/
├── apps/
│   ├── web/          # Next.js dashboard
│   └── worker/       # cron jobs (prices, news, rebalance, daily reco, snapshot)
├── packages/
│   ├── ai/           # Anthropic client, prompts, zod schemas
│   ├── db/           # Prisma schema + client + portfolio history util
│   ├── news/         # RSS parser + curated feeds
│   └── prices/       # Coinbase, metals.dev, Yahoo adapters + asset catalog
├── docker-compose.yml
├── Dockerfile.web
├── Dockerfile.worker
└── railway.toml
```

## Local setup

Requires Node 22, pnpm 8, Docker.

```bash
# 1. Install deps
pnpm install

# 2. Start Postgres (docker-compose maps to localhost:5433 to dodge a host Postgres)
docker compose up -d

# 3. Configure env
cp .env.example .env
cp .env.example apps/web/.env.local
cp .env.example apps/worker/.env

# Generate bcrypt password hash (escape any `$` with `\$` when you paste)
pnpm --filter web exec tsx scripts/hash-password.ts 'your-password'

# Generate NextAuth secret
openssl rand -base64 32

# Paste both into all three env files. Set OPPOSITE_ANTHROPIC_API_KEY.

# 4. DB schema + seed
pnpm --filter @opposite/db exec prisma db push
pnpm --filter @opposite/db exec tsx prisma/seed.ts

# 5. Run web + worker (separate terminals)
pnpm dev:web      # http://localhost:3001
pnpm dev:worker
```

The seed creates a placeholder Profile + sample BTC asset. Login with the email/password you set in `.env`.

### Why `OPPOSITE_ANTHROPIC_API_KEY` and not `ANTHROPIC_API_KEY`

Some shells (notably Claude Code CLI) export an empty `ANTHROPIC_API_KEY=""` to prevent agents from inheriting credentials. That empty value shadows the one loaded from `.env.local` at process spawn. Code prefers `OPPOSITE_ANTHROPIC_API_KEY` and falls back to the standard name if the prefixed one isn't set.

## Features

- **Holdings** with inline edit, lots tracking (avg cost, P&L), live `% actual`, AI target column, risk bar.
- **Asset picker** with curated catalog (~65 assets) + live search via Yahoo and Coinbase product list. No free-form symbols allowed for non-manual assets — every entry has a verified `priceSource` + `priceSourceId`.
- **Rebalance** page with sliders that auto-redistribute the remainder proportionally (drag-snapshot preserves ratios when sliding through 100%).
- **Risk overlay** (advisory) — Claude proposes a per-asset target each day, server-side clamped to `[targetPct − tol, targetPct + tol]`. Never triggers alerts on its own; it's a second opinion.
- **Recommendations** with SSE streaming so you can watch Claude's response generate live, with a cancel button.
- **Portfolio deltas** — % change across 24h / 7d / 30d / 90d / YTD / 1y / All. Backed by daily snapshots that backfill retroactively when you add lots with past `acquiredAt`.
- **Profile interview** — Claude asks for age, income, horizon, risk tolerance, restrictions, etc., then generates the profile markdown via tool use. Editable freely afterwards.
- **Settings** — light/dark, density, decimal separator (en-US dots vs es-ES commas) persisted in cookie.
- **News** — filterable RSS feed by asset tag.

## Worker jobs

| Cron | Job |
| --- | --- |
| `*/5 * * * *` | Refresh crypto prices (Coinbase) + rebalance check |
| `*/15 * * * *` | Refresh metals + equity (Yahoo) + rebalance check |
| `0 * * * *` | Refresh news feeds |
| `0 8 * * *` | Daily AI recommendation (Claude) |
| `55 23 * * *` | Daily portfolio snapshot |

All in `Europe/Madrid` timezone (configurable via `TZ`).

## Deploy (Railway)

Two services from this repo:

- **web** — `Dockerfile.web`, exposes port 3000.
- **worker** — `Dockerfile.worker`, no exposed port.

Both share `DATABASE_URL` from a Railway Postgres addon plus the env vars from `.env.example`.

## Notes & limitations

- Single user. No multi-tenancy. Auth is one hash in env.
- Cash quantity = `manualValue + sum(lot.quantity)`. Add a lot with negative quantity to model a withdrawal.
- AI risk assessment is qualitative LLM reasoning — not Monte Carlo, not MPT, not backtesting. Quality scales with profile detail.
- Snapshot backfill walks day-by-day; for years of history initial run is slow.

## License

Private. No license granted.
