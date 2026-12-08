# Superteam Earn — Long Tail Track Submission Draft

Draft answers for the Track 1 (Insight & Data Stories / Analytics, Data & Media) submission form. Update placeholder links (`[ADD ...]`) right before submitting before **15 Dec 2026, 23:59 UTC**.

---

### Link to Your Submission*
`https://wissen-three.vercel.app/`

### Tweet Link
`[ADD LAUNCH / PROGRESS X THREAD URL tagging @coingecko_api and @superteam]`

### Public GitHub Repository*
`https://github.com/Hogwartsofweb3/Wissen`

### Demo Video (up to 3 minutes, YouTube / Loom / X, public link)*
`[ADD 3-MINUTE DEMO VIDEO LINK]`

### Project Name and One-Line Pitch*
**Wissen — Solana research that gets graded.** A Solana research and publishing engine that tracks week-on-week sector rotation, stamps every forecast hash on Solana via the Memo program, and scores every call Hit, Miss, or Open against fresh CoinGecko data.

### What role does CoinGecko API play in your project?*
CoinGecko API is the sole quantitative engine behind Wissen—code computes every number directly from live CoinGecko endpoints, while the AI layer only drafts prose and is hard-blocked by an automated Number-Check script if even one figure doesn't match the computed JSON.

Specifically, Wissen uses:
- **`/coins/markets` (by category & IDs)** + **`/coins/list?include_platform=true`** to construct a true Solana-specific universe across 6 sectors (RWA, DePIN, AI, Payments, DeFi, Memecoins), excluding stablecoins and wrapped/bridged multi-chain copies.
- **`/onchain/networks/solana/tokens/multi/{addresses}`**, **`/pools`**, **`/info`**, and **`/top_holders`** to enforce transparent Solana DEX liquidity ($250k+), 24h volume ($25k+), and pool-age (14d+) filters, plus holder concentration and mint/freeze/honeypot security flags.
- **`/coins/{id}/market_chart`** on demand to compute the 7-day **Rotation Delta** (with an Ex-Largest Token concentration check and equal-weight scale check) and intra-window forecast grading—with zero long-term raw API storage, complying strictly with CoinGecko's hackathon retention policy (TTL < 24h + `npm run purge`).
- **`/coins/top_gainers_losers`** cross-checked with onchain liquidity filters for Top 10 weekly movers.
- **`/news`** and **`/insights`** to trigger evidence-backed Solana news stories wrapped in live price and DEX liquidity.

Every published figure links to its exact CoinGecko endpoint and fetch timestamp via an interactive click-to-source panel.

### How does your project use Solana?*
1. **Immutable On-Chain Forecast Stamps (SPL Memo Program):** Every weekly thesis and sector rotation call is serialized to deterministic canonical JSON, hashed with SHA-256, and stamped on Solana (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) as `wissen:v1|<forecastId>|<sha256>`. Anyone can paste the forecast JSON on `/verify` (or change a single character to test tamper detection) and verify it directly against Solana RPC and Solana Explorer.
2. **Solana Onchain Data as the Universe Gate:** Solana pool reserves, pool age, top-10 holder concentration, and mint/freeze authorities decide which tokens qualify for rotation math, spotlights, and gainers/losers.
3. **Solana Actions / Blinks (`/actions.json`, `/api/actions/call/[id]`):** Any stamped forecast can be shared as a research-only Blink displaying its dynamic SVG card, status, SHA-256 stamp, a link to verify on-chain, and an optional zero-SOL Memo bookmark transaction (`wissen:follow:v1|<id>|<hash>`).
4. **Wallet-Connected Personal Scorecard:** Readers connect Phantom/Solflare (or watch any Solana address) on `/scorecard` to track a personal watchlist synced with on-chain `wissen:follow:v1` Memo transactions.

### Team Members' X Handles*
`[ADD YOUR X HANDLE(S)]`

### Any feedback on building with CoinGecko API?
- The Analyst plan's batch onchain endpoint (`/onchain/networks/solana/tokens/multi/{addresses}`) was essential—it made filtering 400+ Solana candidates by real Solana DEX liquidity fast and solved the problem of multi-chain tokens (like LINK or WBTC) inflating `solana-ecosystem` market cap totals.
- Suggestion: adding a native `solana_only=true` filter or Solana-scoped market-cap field to `/coins/categories` (currently `solana-ecosystem` returns `market_cap: 0` on `/coins/categories`) and exposing pool creation timestamps on the batch `tokens/multi` response would cut dozens of per-token `/pools` calls when screening long-tail Solana tokens.

### Anything Else?
- Wissen is built from scratch starting 3 Dec 2026 (not a reskinned Builder Kit recipe—the Analytics recipe tracks tokenized stocks by issuer, whereas Wissen is a cross-sector rotation engine + verifiable forecast scorecard with a hard Number-Check gate and human approval queue).
- Strictly research, not financial advice: Wissen never says "buy", requires bull case + bear case + invalidation level on every thesis, and blocks any draft containing directive buy language.
- Full Data Policy & one-command data purge (`npm run purge`) documented in `README.md`.
