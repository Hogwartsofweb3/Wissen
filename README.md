# Wissen

**Solana research that gets graded.**

**Live App:** [https://wissen-three.vercel.app/](https://wissen-three.vercel.app/)  
**Hackathon Track:** Track 1, Insight and Data Stories (CoinGecko x Superteam Long Tail Hackathon)  
**Source of Truth:** [SPEC.md](SPEC.md) · **Submission Pack:** [docs/submission.md](docs/submission.md)

Wissen is an evidence-based Solana research and publishing platform powered by live CoinGecko API data. Every week it measures where capital is rotating across Solana sectors, publishes a 6-slide fundamentals Investment Thesis, surfaces two liquidity-screened Daily Altcoin Spotlights with live CoinGecko catalysts, and locks every forecast on **Solana Mainnet** with the SPL Memo program so calls can never be edited after the fact, only scored publicly against reality.

> Research only, not financial advice. Wissen never says "buy". Every thesis carries a bull case, bear case, invalidation level ("wrong if below"), and live data sources.

---

## Screenshots

### 1. Live Overview & Interactive Research Hub
![Wissen Live App Overview](docs/screenshots/live-app-overview.png)

### 2. Daily Altcoin Spotlights (Liquidity, Holders, Catalysts & Safety Checks)
![Wissen Daily Altcoin Spotlights](docs/screenshots/daily-spotlights.jpg)

### 3. Public Scorecard & 7-Day Market Share Rotation Cards
![Wissen Share Cards](docs/screenshots/share-cards.png)

---

## What Wissen Delivers

- **Weekly Research Issue (`/issue`):** Live 7-Day Market-Share Rotation Data across 6 Solana sectors (`RWA`, `DePIN`, `DeFi`, `AI`, `Payments`, `Memecoins`), Ex-Largest concentration check, equal-weight sector index, and Top-3 protocol comparison in the winning sector.
- **6-Slide Weekly Investment Thesis (`/thesis`):** Multi-page `01 / 06` to `06 / 06` fundamentals deck combining CoinGecko markets, 90-day history, Solana DEX liquidity, supply/FDV, and holder checks with DefiLlama Solana TVL, stablecoin deposits, and protocol revenue / P/S ratios. Export any slide or download all 6 slides as PNGs.
- **Public Scorecard (`/scorecard` & `/scorecard/[id]`):** Expectation vs Reality grading (`Hit`, `Miss`, `Open`) checked against fresh CoinGecko prices, with a visual range bar and optional Solana wallet Personal Watchlist sync.
- **Daily Altcoin Spotlights (`/spotlights`):** Two daily Solana coins from the leading sectors, automatically excluding honeypot-flagged tokens, enriched with CoinGecko `/news` & `/insights` catalysts (or honest onchain facts when no announcement exists).
- **Filtered Top 10 Weekly Gainers & Losers (`/gainers`):** Strips out micro-cap wash-traded junk using published thresholds (`Solana Liquidity >= $250,000`, `24h Volume >= $25,000`, `Pool Age >= 14 days`, `Market Cap >= $1.0M`).
- **Verify & Share Hub (`/verify` & `/share`):** Recompute any call's canonical SHA-256 fingerprint, verify its **Solana Mainnet** Memo transaction on-chain, run a live Tamper Test, cross-check live CoinGecko news, and export PNG cards, X threads, and Markdown digests.

---

## How Wissen Differs from the Builder Kit Reference Recipe

The Track 1 Analytics Builder Kit reference recipe focuses on a single-asset dashboard ("Tokenized stocks on Solana"). Wissen is built from scratch as a full Solana research and accountability engine:

1. **Solana-native sector rotation engine:** Builds a verified Solana-only universe filtered by onchain DEX pool liquidity, 24h volume, and pool age, then computes 7-day market-share rotation with Ex-Largest concentration checks and equal-weight scale checks.
2. **Cryptographic accountability on Solana Mainnet:** Every forecast is serialized to canonical JSON, hashed with SHA-256, and stamped on Solana Mainnet via the SPL Memo program before outcomes play out, then graded automatically as Hit, Miss, or Open.
3. **5-pillar fundamentals + shareable research workflow:** Combines CoinGecko market & onchain data with DefiLlama TVL/revenue to produce downloadable 6-slide decks, daily catalyst spotlights, Solana Actions/Blinks, and PNG social cards.

---

## Quick Start (One-Command Local Setup)

Requires **Node.js 20+**.

```bash
git clone https://github.com/Hogwartsofweb3/Wissen.git
cd Wissen
npm install
cp .env.example .env        # add your COINGECKO_API_KEY
npm run ping                # verifies connectivity to CoinGecko Pro API
npm run dev                 # opens at http://localhost:3000
```

> **Judge / Demo Mode:** Even before running any CLI build scripts, `npm run dev` loads the full UI immediately with the two live **Solana Mainnet** stamped forecasts in `outputs/forecasts.json` and fetches live CoinGecko data on demand through `/api/issue`, `/api/thesis`, `/api/spotlights`, `/api/gainers`, and `/api/scorecard/live`.

### Available Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the Next.js app locally on `http://localhost:3000` |
| `npm run build` / `npm start` | Production build and server |
| `npm run ping` | Verifies your `COINGECKO_API_KEY` against `/ping` |
| `npm run rotation` | Builds the live 7-day Solana sector rotation report |
| `npm run issue:build` | Builds the full weekly package (Rotation, Top-3 Comparison, Spotlights, News) |
| `npm run gainers` | Builds the liquidity-filtered Top 10 weekly Solana gainers & losers |
| `npm run draft:weekly` | Drafts the weekly note and runs the hard Number-Check verification gate |
| `npm run wallet:init` | Generates a dedicated local Solana keypair (gitignored) |
| `npm run wallet:status` | Prints active Solana cluster, public key, and SOL balance |
| `npm run forecast -- list` | Lists all logged forecasts, Memo stamps, and Hit/Miss/Open summary |
| `npm run forecast -- stamp <id>` | Stamps a forecast's canonical SHA-256 hash onto Solana via SPL Memo |
| `npm run forecast -- verify <id>` | Recomputes SHA-256 locally and verifies it against the on-chain Solana Memo |
| `npm run forecast -- score` | Fetches fresh CoinGecko prices and grades open calls Hit, Miss, or Open |
| `npm test` | Runs all 53 Vitest unit tests across 14 test suites |
| `npm run typecheck` | Runs strict TypeScript checks (`tsc --noEmit`) |
| `npm run purge` | Deletes all cached CoinGecko data in one command |

---

## How CoinGecko API Is Used

CoinGecko API data drives every computed metric on Wissen. Plain TypeScript code computes every figure, and every data panel includes a click-to-source drill-down showing the exact CoinGecko endpoint and fetch timestamp:

- **`GET /ping`:** API connectivity check.
- **`GET /coins/markets` (by category & by IDs):** Solana ecosystem universe, market caps, 24h/7d moves, circulating/total supply, FDV, and fresh live prices for Scorecard grading (`ttlSeconds: 0`).
- **`GET /coins/list?include_platform=true`:** Maps CoinGecko coin IDs to verified Solana mint addresses (`platforms.solana`).
- **`GET /coins/{id}/market_chart`:** On-demand 7-day and 90-day historical market caps and prices for Sector Rotation and Relative Strength vs SOL.
- **`GET /onchain/networks/solana/tokens/multi/{addresses}`:** Batch Solana DEX pool liquidity (`total_reserve_in_usd`) and 24h onchain volume to filter out multichain/illiquid noise.
- **`GET /onchain/networks/solana/tokens/{address}/pools`:** Oldest meaningful pool age check (`>= 14 days`).
- **`GET /onchain/networks/solana/tokens/{address}/info` & `/top_holders`:** Mint authority, freeze authority, honeypot exclusion, GT score, token descriptions, and top-10 holder concentration.
- **`GET /coins/top_gainers_losers`:** Cross-referenced against the verified Solana universe for Top 10 Weekly Movers.
- **`GET /news` & `GET /insights`:** Live per-coin catalyst lookup for Daily Spotlights and live news cross-checks on `/verify`.

Data by [CoinGecko API](https://www.coingecko.com/en/api).

---

## How Solana Is Used

1. **Live Solana Mainnet Memo Stamps (`mainnet-beta`):**
   Every forecast is serialized to deterministic canonical JSON (sorted keys, compact UTF-8), hashed with SHA-256, and anchored on **Solana Mainnet** using the SPL Memo program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`):

   ```text
   wissen:v1|<forecastId>|<sha256-hex>
   ```

   **Live Verified Mainnet Stamps:**
   - Sector Call (`w-2026-12-09-sector-rwa`, Slot `479470554`): [View on Solana Explorer](https://explorer.solana.com/tx/5CwB6gmbDB3VgELp48graFZ7FQD5yCRgbffhLHckfU7Ju4WWVq3Xh48wd8HktJCujSWfHJ8fkitnZ7dGYCesrUY8)
   - Token Thesis (`w-2026-12-09-token-cards`, Slot `479470573`): [View on Solana Explorer](https://explorer.solana.com/tx/2dCH3MfeHrzJwwLQb5rLbyWCHC5S9NVcor8WqoVHtCRs43zPi9pSvD8DW87fM7CChzzEqmFVmnqeBCoJdgjC6YF)

2. **Solana Onchain Pool & Security Screening:**
   Solana DEX liquidity, pool age, top-10 holder share, mint/freeze authority, and honeypot flags determine which tokens qualify for Wissen's universe and spotlights.
3. **Solana Actions / Blinks:**
   `/actions.json` and `/api/actions/call/[id]` implement Solana Actions v2.2 so any stamped call can be shared as a research-only Blink with its verification proof and an optional zero-SOL research bookmark Memo (`wissen:follow:v1|<id>|<hash>`). No swap or payment instructions are ever included.
4. **Wallet-Connected Personal Watchlist:**
   Connect Phantom or Solflare (or watch any Solana address) on `/scorecard` to filter a personal watchlist synced with on-chain `wissen:follow:v1` Memo bookmarks (`/api/wallet/follows`).

### How to Verify a Forecast Hash Against Solana

1. **In the app:** Open [`/verify`](https://wissen-three.vercel.app/verify), pick any logged call, and click **Verify Now**. Switch to **Tamper Test** and change a single digit in the JSON to watch Solana reject the edit.
2. **From the CLI:** `npm run forecast -- verify w-2026-12-09-token-cards`
3. **Independently:** Hash the canonical JSON string (UTF-8, no trailing newline) with `sha256sum` and compare the 64-character hex digest to the Memo instruction on [Solana Explorer](https://explorer.solana.com).

---

## Data Policy (CoinGecko Compliance)

Wissen strictly follows CoinGecko's hackathon data retention rules:

- **No long-term database of CoinGecko responses.** Zero raw CoinGecko API responses are stored in a database or committed to Git.
- **Short-lived cache only (<24h TTL):** Used solely for rate-limit protection (`.cache/` locally, gitignored; `os.tmpdir()` + in-memory on Vercel), with expired entries automatically purged.
- **History on demand:** 7-day and 90-day baselines are fetched live from CoinGecko historical endpoints at run time.
- **Only Wissen's own outputs persist:** Canonical forecast records, SHA-256 hashes, Solana Memo transaction signatures, Hit/Miss results, and editorial notes.
- **Fresh scoring:** The Scorecard always fetches live prices (`ttlSeconds: 0`).
- **One-command purge:** `npm run purge` deletes all cached CoinGecko data immediately. All cached CoinGecko data will be purged once hackathon winners are announced (22 Dec 2026).

---

## Security

- API keys (`COINGECKO_API_KEY`) and Solana keypairs (`mainnet-keypair.json`, `devnet-keypair.json`) live strictly in local `.env` or Vercel environment variables and are gitignored.
- `.env.example` contains variable names with empty values only.
- Memo stamping uses a dedicated low-balance burner wallet (`3upKFn17bu2sfaXvkApQoHTMPoCRpDF5JFeRFuCBoj2o`), never a personal wallet.
