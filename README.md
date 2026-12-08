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
| `npm run issue:build` | Builds the full weekly package (Rotation, Top-3 Protocol Comparison, 2 Daily Spotlights, News Stories) |
| `npm run gainers` | Builds the filtered Top 10 weekly Solana gainers & losers |
| `npm run draft:weekly` | Drafts the weekly note via Claude (or fallback) and runs the hard Number-Check gate |
| `npm run wallet:init` | Creates a dedicated local devnet keypair (`devnet-keypair.json`, gitignored) |
| `npm run wallet:status` | Prints the active Solana cluster, public key, and SOL balance |
| `npm run forecast -- list` | Lists all logged forecasts, Memo stamps, and Hit/Miss/Open summary |
| `npm run forecast -- stamp <id>` | Posts a forecast's canonical SHA-256 hash to Solana via the Memo program |
| `npm run forecast -- verify <id>` | Recomputes the hash locally and checks it against the on-chain Memo transaction |
| `npm run forecast -- score` | Fetches fresh CoinGecko data and grades open forecasts Hit, Miss, or Open |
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

- **Solana onchain data** (pools, liquidity, holders, security flags) decides which tokens qualify for the Solana universe.
- **Immutable Memo stamps:** Every thesis and sector forecast is serialized to deterministic canonical JSON (sorted keys, compact UTF-8), hashed with SHA-256, and posted on Solana using the SPL Memo program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) in the format:

```text
wissen:v1|<forecastId>|<sha256-hex>
```

Devnet is the default (`SOLANA_CLUSTER=devnet`). Switching to `mainnet-beta` requires only updating `SOLANA_CLUSTER`, `SOLANA_RPC_URL`, and pointing `SOLANA_KEYPAIR_PATH` (or `SOLANA_KEYPAIR_JSON`) to a dedicated funded wallet.

- **Solana Actions / Blinks:** `/actions.json` and `/api/actions/call/[id]` implement Solana Actions v2.2 so any stamped forecast can be shared as a research-only Blink with its dynamic SVG card (`/api/card`), verification link, and an optional zero-SOL research bookmark Memo transaction (`wissen:follow:v1|<id>|<hash>`). No swap or payment instructions are ever included.
- **Wallet-connected Personal Scorecard:** Connect Phantom or Solflare (or watch any Solana address) on `/scorecard` to filter a personal watchlist synced with on-chain `wissen:follow:v1` Memo bookmarks (`/api/wallet/follows`).

### How to verify a forecast hash against its Solana transaction

1. **In the app:** Open `/verify`, pick any logged forecast (or switch to manual mode to paste raw JSON + transaction signature), and click **Verify**. Change a single character in the JSON to confirm tamper detection rejects it.
2. **From the CLI:**
   ```bash
   npm run forecast -- verify <forecast-id>
   ```
3. **Independently:** Take the canonical JSON string shown on `/verify`, compute `sha256sum` (UTF-8, no trailing newline), and compare the 64-character hex digest to the Memo instruction shown on [Solana Explorer](https://explorer.solana.com).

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
