# Wissen

**Solana research that gets graded.**

Wissen is an evidence-based Solana research and publishing engine powered by live CoinGecko data. It tracks week-on-week sector rotation, filters illiquid noise to draft daily spotlights, weekly theses and news, and stamps every forecast on Solana with the Memo program so it can be scored automatically: expectation against reality.

> Research, not financial advice. Wissen never says "buy". Every thesis carries a bull case, bear case and invalidation level.

**Status:** under active development for the CoinGecko x Superteam Long Tail hackathon, Track 1 (Insight and data stories). The full plan is in [SPEC.md](SPEC.md), which is the source of truth for the project.

## Quick start

Requires Node 20+.

```bash
git clone https://github.com/Hogwartsofweb3/Wissen.git
cd Wissen
npm install
cp .env.example .env        # then add your CoinGecko API key
npm run ping                # checks your key against CoinGecko
npm run dev                 # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the app locally |
| `npm run build` / `npm start` | Production build and server |
| `npm run ping` | Calls CoinGecko `/ping` with your key |
| `npm run rotation` | Builds the live sector rotation report (a few minutes, a few hundred API calls) |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run purge` | Deletes all cached CoinGecko data |

## How CoinGecko API is used

CoinGecko data drives every number Wissen publishes. Code computes the numbers, and the AI only writes prose from structured JSON. Endpoints in use (all confirmed against a live key, see SPEC section 7):

- `/coins/markets` by category, `/coins/list?include_platform=true`: the Solana token universe and market caps
- `/coins/{id}/market_chart`: the 7-days-ago baseline for the Rotation Delta
- `/coins/top_gainers_losers`: weekly gainers and losers
- `/onchain/networks/solana/...` (token info, pools, top holders) and onchain megafilter: liquidity, pool age, holder and security checks
- `/news` and `/insights`: story triggers and per-coin context

Data by [CoinGecko API](https://www.coingecko.com/en/api).

## How Solana is used

- Solana onchain data (pools, liquidity, holders, security flags) decides which tokens count.
- Every thesis and sector forecast is hashed (SHA-256 of a canonical JSON record) and posted with the Memo program on devnet. Anyone can recompute the hash and match it to the transaction.

_Details and a verification walkthrough will be added as these modules land._

## Data Policy

Wissen follows CoinGecko's hackathon data retention rules:

- **No long-term store of CoinGecko responses.** There is no database of raw API data.
- **Short-lived cache only.** Responses are cached for rate-limit protection, with a TTL that is hard-capped under 24 hours and expired entries purged automatically. The cache lives in `.cache/`, which is gitignored.
- **History on demand.** The 7-days-ago baseline is fetched from CoinGecko's historical endpoints at run time. Only the computed result is kept.
- **We store only our own outputs:** theses, forecasts (entry price, target, invalidation level, date), Memo transaction hashes, Hit/Miss results, and draft and approved text.
- **Scoring uses fresh data:** the scorer fetches the current price when it runs.
- **Purge:** `npm run purge` deletes all cached CoinGecko data in one command. All CoinGecko data will be deleted after the hackathon winners are announced.
- **No CoinGecko data and no keys are ever committed.**

## Security

API keys and wallet keypairs live only in a local `.env` file. `.env` is gitignored and `.env.example` lists variable names with empty values. Memo transactions use a dedicated devnet wallet, never a personal wallet.
