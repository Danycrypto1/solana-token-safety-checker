# Solana Token Safety Checker

Paste a Solana token mint and get a plain-English risk card before you swap: price, liquidity, DEX pools and their age, mint/freeze authority (from CoinGecko **and** read live from Solana), honeypot flag, holder concentration, the top 40 holders, last-24h buys vs sells and a 7-day price chart, rolled up into a green/yellow/red checklist.

Built from 1 Dec 2026 for the **Long Tail** hackathon by CoinGecko API × Superteam (Consumer Apps track). Everything in this repo was written during the hackathon.

**Live demo: https://solana-token-safety-checker.vercel.app** · Data by CoinGecko API

> The checklist is this app's own heuristic. Its flags and thresholds are not CoinGecko fields, and nothing here is financial advice.

![Home](docs/screenshots/home.png)
![Result](docs/screenshots/result.png)
<!-- TODO: replace with final screenshots/GIFs (2 to 4) before submitting -->

## Setup

Requirements: Node.js 20+ and a CoinGecko Pro API key (registered Long Tail builders get free Analyst access until 31 Dec 2026).

```bash
npm install
cp env.example .env.local      # then put your key in .env.local (gitignored)
npm run build
npm start                      # http://localhost:3000
# or: npm run dev
```

`env.example`:

| Variable | Required | Notes |
| --- | --- | --- |
| `COINGECKO_API_KEY` | yes | Used only on the server, sent as the `x-cg-pro-api-key` header to `https://pro-api.coingecko.com/api/v3`. Never exposed to the browser. |
| `SOLANA_RPC_URL` | no | Defaults to `https://api.mainnet-beta.solana.com`. Use your own RPC for heavier traffic. |

`./start.sh` starts the production server in the background on port 3060 (`PORT=xxxx ./start.sh` to change it). Logs go to `run-logs/`.

## How CoinGecko API is used

All calls go through Next.js API routes (`src/app/api/*`), so the key stays server-side. Responses are cached in memory for 60 seconds. Network ID is `solana`.

| What the card shows | Endpoint | Plan |
| --- | --- | --- |
| Price, FDV, market cap, total liquidity, 24h volume | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` | All paid |
| 24h price change | `GET /onchain/simple/networks/solana/token_price/{address}?include_24hr_price_change=true&include_market_cap=true&include_total_reserve_in_usd=true` | All paid |
| GT Score, GT Verified, mint/freeze authority, honeypot flag, holder count, top-10 share, developer holding | `GET /onchain/networks/solana/tokens/{address}/info` | All paid |
| Top DEX pools with DEX name, pool age, liquidity, volume | `GET /onchain/networks/solana/tokens/{address}/pools?include=dex` | All paid |
| Top 40 holders (Solana max) | `GET /onchain/networks/solana/tokens/{address}/top_holders?holders=40` | Analyst+ |
| Buys vs sells, last 24h (latest 300 trades, anomalous trades excluded) | `GET /onchain/networks/solana/tokens/{address}/trades?trading_period=1d&per_page=300` | Analyst+ |
| 7-day price chart (4h candles, most liquid pool) | `GET /onchain/networks/solana/tokens/{address}/ohlcv/hour?aggregate=4&limit=42` | Analyst+ |
| "A brand-new token" demo button | `GET /onchain/networks/solana/new_pools?include=base_token` | All paid |

Every section is fetched independently, so if one endpoint fails or is rate limited, the rest of the card still renders and that panel says why. Unknown addresses get a clear "no onchain data" message, and `429` responses are shown as a rate-limit message.

Data is attributed as "Data by CoinGecko API" on every page ([attribution guide](https://brand.coingecko.com/resources/attribution-guide)).

## How Solana is used

- **Live mint account read.** `src/app/api/mint/[mint]` uses `@solana/web3.js` `getParsedAccountInfo` against Solana mainnet to read the mint's **mint authority, freeze authority, supply, decimals and token program** (SPL Token or Token-2022). The card shows these side by side with CoinGecko's values, and the checklist trusts the onchain read first.
- **Wallet connect (Phantom).** Connect a wallet and the card shows how much of the checked token you hold, read with `getParsedTokenAccountsByOwner` (`src/app/api/wallet-balance`). Read-only: the app never asks you to sign anything.
- **Solana onchain market data.** Every market number comes from CoinGecko's onchain data for the `solana` network (DEX pools, trades, holders).

## Checklist heuristic

| Check | Green | Yellow | Red |
| --- | --- | --- | --- |
| Mint authority | revoked | active, GT Verified token | active |
| Freeze authority | revoked | active, GT Verified token | active |
| Liquidity (total reserve) | ≥ $1M | ≥ $50K | < $50K |
| Top-10 holders share | < 30% | < 60% | ≥ 60% |
| GT Score | ≥ 70 | ≥ 40 | < 40 |
| Honeypot | not flagged | — | flagged (unknown = gray) |
| Oldest top pool | ≥ 30 days | ≥ 3 days | < 3 days |
| Sell share of 24h volume | ≤ 60% | ≤ 75% | > 75% |
| Holder count | ≥ 5,000 | ≥ 500 (or not indexed yet) | < 500 |
| Developer holding | < 5% | < 15% | ≥ 15% |

Overall badge: 2+ red flags = "Many red flags", 1 red or 3+ yellow = "Some caution flags", otherwise "Few red flags".

## Stack

Next.js 16 (App Router, route handlers as an API proxy), TypeScript, Tailwind CSS v4, `@solana/web3.js`. No database.

## Security

- Never commit keys: `.env*` is gitignored and only `env.example` is tracked.
- The key is read from `process.env` inside server-only modules (`import "server-only"`).
