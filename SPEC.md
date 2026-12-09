# Wissen: Project Spec

Source of truth for this project. If a chat, a tool or an AI assistant disagrees with this file, this file wins until it is edited on purpose. Read it fully before changing any code.

**Track:** Track 1, Insight and data stories (CoinGecko x Superteam hackathon)
**Status key:** [CONFIRMED] checked against the docs or a real response. [UNCONFIRMED] named in the hackathon brief or by an assistant, not yet tested on our key. Never build on an [UNCONFIRMED] endpoint before testing it.

---

## 1. What Wissen is

Wissen is a research and publishing engine for Solana. Each week it finds which sectors are gaining market share, writes a narrative note, picks a thesis from the winning sector, and publishes two altcoin spotlights per day. Every forecast is hashed and stamped on Solana with the Memo program, then automatically scored against later data. The public record of hits and misses is the headline feature.

Tagline: *Solana research that gets graded.*

Wissen publishes research, not financial advice. See section 9.

## 2. Hard rules

1. **Code computes every number. The AI only writes prose.** The AI receives structured JSON and may not introduce a figure that is not in it.
2. **Number check before publishing.** A script extracts every number from a draft and verifies it against the JSON. Any mismatch rejects the draft.
3. **Every claim links to its data.** Each figure in published output carries a source reference (endpoint and timestamp).
4. **Human approval before anything is published.** Nothing is sent automatically.
5. **Forecasts are immutable.** Once logged, a forecast is hashed and stamped on Solana. It is never edited, only scored.
6. **CoinGecko data retention rules in section 6 are mandatory.**
7. **No secrets in the repo.** See section 8.

## 3. Product modules

1. **Narrative Rotation Tracker (lead module).** Week-on-week change in each Solana sector's share of tracked market cap, plus an auto-written weekly note.
2. **Protocol comparison.** Compares the top 3 protocols inside the winning sector.
3. **Weekly thesis.** One token from the winning sector: bull case, bear case, invalidation level, risk flags. Logged as a forecast.
4. **Altcoin spotlights.** Two per day, from the leading sectors, with liquidity and holder checks.
5. **Top 10 weekly gainers and losers.** With filters so illiquid junk does not appear.
6. **News stories.** Headlines from the news endpoint used as triggers; the story is built from price, liquidity and insight data around the headline.
7. **Scorecard (Expectation vs Reality).** Scores token forecasts and sector forecasts as Hit, Miss or Open.
8. **Returning-user hooks and share cards [NEW].** Reasons to come back and to share:
   - Weekly digest as email and as an X thread export (human-approved, never automatic).
   - Shareable cards for each rotation chart, spotlight and scored call, each carrying its source line and a "Verified on Solana" mark when stamped.
   - "Sector of the week" card.
   - Hit-rate badge, showing the running Hit / Miss / Open count.
9. **Click-to-source drill-down [NEW].** Every published number opens a panel showing its endpoint, timestamp and the computation behind it (rule 3 made visible).
10. **Verify page [NEW].** Paste a forecast or its hash, see the canonical record, the recomputed SHA-256, the Solana transaction signature and an explorer link, with a clear match / no match result.

Cut order if time runs short: protocol comparison, then news stories, then spotlights. Never cut the rotation tracker or the scorecard.

## 4. Pipeline

```
COLLECT   fetch CoinGecko data on demand (short-lived cache only)
   v
COMPUTE   plain code: filters, sector shares, risk flags, comparisons
   v
FORECAST  log thesis/sector call -> hash -> Solana Memo transaction
   v
WRITE     AI drafts prose from structured JSON + style profile
   v
CHECK     number-check script verifies every figure
   v
APPROVE   human reviews and approves
   v
PUBLISH   web page / email / X thread
   v
SCORE     daily job fetches fresh data and marks forecasts Hit/Miss/Open
```

## 5. Sector rules (Narrative Rotation Tracker)

- **Universe:** Solana ecosystem tokens only. CoinGecko categories are global, so Wissen must build the Solana-specific universe itself and then bucket tokens into sectors.
- **Sectors tracked:** AI, DePIN, Payments, RWA, DeFi, Memecoins (confirm final list after testing category data).
- **One sector per token:** each token is counted once, under its primary sector. State this rule on the page.
- **Metric:** Rotation Delta = sector share of tracked Solana market cap today minus the same share 7 days ago.
- **Concentration check:** always show each sector's change with and without its largest token.
- **Scale check:** also show a sector index so small sectors are not hidden by memecoins.
- **Liquidity filter:** tokens below a minimum liquidity and pool age are excluded from sector maths. Thresholds live in one config file and are shown on the page.

## 6. CoinGecko data policy (mandatory)

CoinGecko team statement: users are encouraged to delete cached data every 24 hours, and all API data **must be deleted once the hackathon has ended (after winners are announced).**

Design consequences:

- **No long-term raw data store.** Do not build a database of CoinGecko responses.
- **Cache TTL under 24 hours**, with an automatic purge job. Used only for rate-limit protection.
- **History on demand.** The 7-days-ago baseline comes from CoinGecko's historical endpoints at run time. Compute the result, keep only the result.
- **Store only our own outputs:** theses, forecasts (entry price, target, invalidation level, date), Memo transaction hashes, Hit/Miss results, draft and approved text. Whether computed values such as sector shares may persist is an open question (below).
- **Scoring uses fresh data:** the scorer fetches the current price when it runs.
- **Purge script:** `scripts/purge_data` deletes all cached CoinGecko data in one command. Run it after winners are announced.
- **Public repo:** no CoinGecko data committed, ever. Cache and database paths are in `.gitignore`.
- **README must include a Data Policy section** stating the above.
- **Demo:** record the demo video while the key is active. Do not depend on stored data for the demo.

**Open questions for the CoinGecko team (get answers in writing):**
1. May derived values (sector shares, scores, forecasts with entry prices) persist, or only raw responses?
2. Is a rolling 7-day window acceptable for the week-on-week feature, or must we use historical endpoints?
3. May demo videos and README screenshots show hackathon-period data after the event ends?

## 7. Endpoints

Status as of the last test. Update this table after every test call. Save no raw responses in the repo; record only field names and notes here.

| Purpose | Endpoint | Status |
|---|---|---|
| Key / connectivity | `GET /ping` with header `x-cg-pro-api-key`, base `https://pro-api.coingecko.com/api/v3` | [CONFIRMED 8 Dec] 200 |
| Latest crypto news | `GET /news` | [CONFIRMED 8 Dec] returns 10 items by default. Fields: `title,url,image,author,posted_at,type,source_name,related_coin_ids`. `related_coin_ids` is often empty, so match by coin needs the `coin_id` filter. |
| AI Coin Insights | `GET /insights` | [CONFIRMED 8 Dec] 10 items by default. Fields: `title,description,related_coin_ids,posted_at`. Only returned Bitcoin items unfiltered, so filter by `coin_id` for other coins. |
| Category list | `GET /coins/categories/list` | [CONFIRMED 8 Dec] 861 ids. Solana ones: `solana-ecosystem`, `solana-meme-coins`. Sector ids found: `depin`, `artificial-intelligence`, `ai-agents`, `real-world-assets-rwa`, `decentralized-finance-defi`, `payment-solutions`, `meme-token`, `stablecoins`. |
| Categories with market data | `GET /coins/categories` | [CONFIRMED 8 Dec] 784 rows. `solana-ecosystem` shows mcap 0 here, so do not use it for Solana totals. Compute from tokens instead. |
| Markets by category | `GET /coins/markets?category=solana-ecosystem&per_page=250&page=N` | [CONFIRMED 8 Dec] 250 per page, **more than 2,000 tokens** (8 pages all full). Supports `price_change_percentage=24h,7d`. Fields include `market_cap,total_volume,current_price,price_change_percentage_7d_in_currency`. |
| Solana address map | `GET /coins/list?include_platform=true` | [CONFIRMED 8 Dec] 20,954 coins, 6,955 with a Solana address (`platforms.solana`). 1,996 of the first 2,000 ecosystem tokens have one. |
| Historical market data | `GET /coins/{id}/market_chart?vs_currency=usd&days=N&interval=daily` | [CONFIRMED 8 Dec] `days=365` returns 366 daily points of prices, market_caps, total_volumes. `days=8` returns 9. Enough for the 7-day baseline. |
| Historical snapshot | `GET /coins/{id}/history?date=DD-MM-YYYY` | [CONFIRMED 8 Dec] returns `market_data`. |
| Top gainers and losers | `GET /coins/top_gainers_losers?vs_currency=usd&duration=7d&top_coins=1000` | [CONFIRMED 8 Dec] 30 gainers and 30 losers. Fields: `id,symbol,name,image,market_cap_rank,usd,usd_24h_vol,usd_7d_change`. Global, not Solana-only, so intersect with the Solana universe. |
| Onchain token info | `GET /onchain/networks/solana/tokens/{address}/info` | [CONFIRMED 8 Dec] fields incl. `coingecko_coin_id,gt_score,gt_verified,holders,mint_authority,freeze_authority,is_honeypot,categories,twitter_handle,description`. Good for risk flags. |
| Onchain token pools | `GET /onchain/networks/solana/tokens/{address}/pools` | [CONFIRMED 8 Dec] 20 pools. Fields incl. `reserve_in_usd,volume_usd,pool_created_at,market_cap_usd,fdv_usd,price_change_percentage,transactions`. Source for liquidity and pool age. |
| Top holders | `GET /onchain/networks/solana/tokens/{address}/top_holders` | [CONFIRMED 8 Dec] 200, returns `last_updated_at,holders`. |
| Onchain tokens batch | `GET /onchain/networks/solana/tokens/multi/{addr1,addr2,...}` | [CONFIRMED 8 Dec] up to 30 addresses per call. Fields: `address,symbol,coingecko_coin_id,price_usd,total_reserve_in_usd,volume_usd{h24},market_cap_usd,fdv_usd`. `total_reserve_in_usd` is liquidity across Solana pools only, which is what separates Solana-native tokens from multichain ones (e.g. Chainlink: 66k liquidity vs 5.6B market cap). |
| Megafilter | `GET /onchain/pools/megafilter?networks=solana&page=1` | [CONFIRMED 8 Dec] 200 on our key, 20 pools per page. Same fields as pools. Filter params still to test. |
| Trending pools | `GET /onchain/networks/solana/trending_pools` | [CONFIRMED 8 Dec] 200. |
| RWA / tokenized assets | `GET /rwas/list` | [CONFIRMED 8 Dec] 1,912 items (stock 1,584, etf 316, commodity 12). Fields `id,symbol,name,asset_type`. Builder Kit also lists `/rwas/{id}`, `/rwas/{id}/market_chart`, `/rwas/{id}/tickers`, `/rwas/issuers/{id}` [UNCONFIRMED, test before use]. |

**Findings that change the design (8 Dec):**
1. `solana-ecosystem` is loose. It includes Tether, USDC, wrapped BTC, Chainlink and other multi-chain assets. The universe needs exclusions (stablecoins via category `stablecoins`, wrapped and bridged assets) plus an onchain Solana liquidity test.
2. Having a Solana address does not mean Solana-native. Sector categories joined to Solana addresses gave RWA 19.3B and DeFi 16.0B, dominated by Chainlink, Ondo, Hashnote and Aave-type assets. Rule needed: count a token only if its Solana pools hold at least a minimum liquidity (thresholds in the config file).
3. Sector categories overlap (AI vs AI agents, memecoins vs Solana meme). Primary-sector assignment needs a fixed priority order, stored in the config file.
4. Rate: a full universe build is hundreds of calls. Analyst plan is 500 RPM and 500k calls, so fine, but cache for under 24h and batch.
5. Raw test responses were kept only in a scratch folder outside the repo. Delete them with the other CoinGecko data after winners are announced.

Rule: a coding agent may only use endpoints marked [CONFIRMED], or must test the endpoint first and then update this table.

## 8. Security

- API key and wallet keypair live only in a local `.env` file or a secrets manager. Never committed.
- `.gitignore` must exclude: `.env`, cache and database files, keypair files, build output.
- `.env.example` lists variable names with empty values.
- Use a **dedicated devnet wallet** for Memo transactions. Never the personal wallet.
- Before every push, check that no key or data file is staged.

## 9. Compliance and framing

- Wissen publishes research with a bull case, bear case and invalidation level. It never says "buy".
- Every published piece carries a clear disclaimer: not financial advice.
- Human approval is required before publishing.
- Check the employer's compliance rules before circulating theses to potential investors.

## 10. Solana integration

- Each thesis and sector forecast is hashed (SHA-256 of a canonical JSON record) and posted with the Memo program. The README shows how to verify a hash against its transaction.
- Onchain data (liquidity, holders, security flags) drives the Solana token universe.
- Stretch: connect a wallet to view a personal version of the scorecard.
- **Solana Actions / Blinks [NEW, stretch]:** a scored call or spotlight can be shared as a Blink that shows the call and its Memo stamp in-feed, with a "verify" action linking to the verify page. Optional "follow this call" action. Blinks carry research only and never trade or payment actions.
- **Optional mainnet stamping [NEW, stretch]:** devnet is the default. Mainnet only with a dedicated funded wallet, never the personal wallet.

## 11. Build order

1. Test calls: category list, Solana token universe, one historical call, `/news`, `/insights`. Update section 7.
2. Short-lived cache plus purge script.
3. Solana universe and sector bucketing.
4. Rotation Delta calculation using on-demand history.
5. Forecast log, hashing and Memo transaction on devnet.
6. Scorer (Hit/Miss/Open) using fresh data.
7. Gainers and losers with filters.
8. AI writing layer, style profile, number-check step.
9. Weekly note, thesis and spotlights.
10. News stories and protocol comparison.
11. Web UI (blue and off-white, see design notes).
12. Share cards, weekly digest export, verify page, click-to-source drill-down [NEW].
13. Stretch: Actions/Blinks, wallet-connected scorecard, mainnet stamping [NEW].
14. README (one-command setup, run steps, `.env.example`, Data Policy section, hash verification how-to), demo mode, 3-minute demo [NEW: setup and demo mode].

## 12. Design notes

- Brand colours: deep blue `#0B1F4B`, bright blue `#1D4ED8`, off-white `#F7F5EF`.
- Font: Inter.
- Do not rely on red and green alone to show gains and losses; use blue and navy plus labels.
- Lead the demo with the scorecard.
- **Style reference [NEW]:** techcrush.pro. Take its structure and tactility, not its colours: thin hard outlines, small zero-blur offset shadows, dot-grid hero, bento cards, scrolling ticker, lift-on-hover and press-down buttons.
- **Premium refinements [NEW]:**
  - Palette stays deep blue, bright blue, off-white. At most one extra accent for emphasis, added only after review.
  - Borders 1.5 to 2px in deep blue, shadows 3 to 4px, radius 12 to 20px. No candy colours, no emoji.
  - Charts are the hero. Use tabular numerals and a clear type hierarchy: Inter for body and data, a tight heavy display weight for headlines.
  - Live rotation ticker in the header (real computed deltas, with source).
  - Purposeful motion only: number counters, chart draw-in, a stamp animation when a call is verified on Solana. Respect `prefers-reduced-motion`.
  - Hit / Miss / Open shown with labels and icons plus blue and navy tones, never red and green alone.
  - At most one or two slightly tilted signature elements, e.g. the "Verified on Solana" stamp.
- **Pages:** Issue (rotation chart, notes), Scorecard, Call detail, Verify, Approval (admin), Spotlights, Gainers and losers.

## 13. Demo script (3 minutes)

1. The weekly issue and sector rotation (30 sec)
2. Click a number to see the data behind it (30 sec)
3. A past call scored on the track record (60 sec)
4. The Solana transaction proving the call was not edited (30 sec)
5. The human approval step before publishing (30 sec)

## 14. Hackathon requirements checklist

- [x] Analyst API key claimed (form deadline: 12 Dec, 23:59 UTC). Key received and `/ping` returned 200 on 8 Dec. Access ends 31 Dec 2026.
- [ ] **Submission deadline: 15 Dec, 23:59 UTC** on Superteam Earn (per the Builder Kit). Winners announced 22 Dec.
- [ ] Submission pack: live app or demo link, public repo, demo video of up to 3 min (YouTube, Loom or X, public link), README.
- [ ] **Submission form (Superteam Earn, Long Tail Track).** Fields, `*` = required. Draft answers live in `docs/submission.md` once written:
  - Link to your submission* (most useful link, public: live app, Loom or GitHub)
  - Tweet link (optional, helps sponsors find and repost)
  - Public GitHub repository* (https://github.com/Hogwartsofweb3/Wissen)
  - Demo video, up to 3 minutes* (YouTube, Loom or X, viewable by anyone with the link)
  - Project name and one-line pitch* (Wissen: Solana research that gets graded.)
  - What role does CoinGecko API play in your project?*
  - How does your project use Solana?*
  - Team members' X handles*
  - Feedback on building with CoinGecko API (optional)
  - Anything else? (optional)
  - Confirmation checkbox that the submission meets the track requirements. Each track needs its own submission.
- [ ] README includes: setup steps, `.env.example`, "How CoinGecko API is used", "How Solana is used", 2 to 4 screenshots or GIFs.
- [ ] "Data by CoinGecko API" attribution shown wherever CoinGecko data appears, following the attribution guide (https://brand.coingecko.com/resources/attribution-guide).
- [ ] Not a Builder Kit recipe with a new skin. The Analytics reference recipe is "Tokenized stocks on Solana". Wissen differs (sector rotation, graded forecasts, Memo stamps), and the README should say so.
- [ ] Built during the hackathon (first commit dated from 1 Dec)
- [ ] CoinGecko data is core to the product
- [ ] Solana integration (Memo stamps, onchain data)
- [ ] README lets a judge run the project end to end (one-command setup, demo mode) [NEW detail]
- [x] Verify page works against a real Memo transaction [NEW] (2 live devnet stamps verified 8 Dec: `mfzJBeW7...`, `3GCrUrbq...`)
- [ ] Every published number opens its source panel [NEW]
- [ ] README has a Data Policy section
- [ ] No keys committed
- [ ] Data purged after winners are announced
- [ ] Progress shared on X, tagging @coingecko_api and @superteam

## 15. Decisions log

| Date | Decision |
|---|---|
| 3 Dec 2026 | Product named Wissen. Track 1. Narrative Rotation Tracker leads. |
| 3 Dec 2026 | Cache-everything plan dropped after CoinGecko retention reply. Short cache, history on demand, store only our own outputs. |
| 9 Dec 2026 | Added dedicated **5-Pillar Investment Thesis Builder (`/thesis`, `/api/thesis`)** covering Solana coins/protocols and tokenized stocks (RWAs), combining CoinGecko markets, 90d history, Solana DEX liquidity, supply/FDV, top-10 holders, and authority checks with DefiLlama Solana TVL, stablecoin deposits, and protocol revenue / P/S ratios. |
| 9 Dec 2026 | Moved Solana stamping to **Mainnet (`mainnet-beta`)** using a dedicated funded burner wallet (`3upKFn17bu2sfaXvkApQoHTMPoCRpDF5JFeRFuCBoj2o`). Public nav simplified to reader pages only: Approval Queue moved to `/admin/approval`, News moved behind the scenes into the **Verify & Share** hub (with X, WhatsApp, and Instagram PNG card export). Plain beginner-friendly English, zero em-dashes, Solana and CoinGecko logos added. |
| 8 Dec 2026 | Step 1 (test calls) done. See section 7. Universe must be filtered by onchain Solana liquidity, not by category alone. Submission deadline is 15 Dec 23:59 UTC. Owner decision: nothing is cut from this spec. Scope and schedule are to be agreed in a planning session. |
| 8 Dec 2026 | Language: **TypeScript** (Next.js web app, Solana web3.js for Memo, wallet adapter and Actions/Blinks). |
| 8 Dec 2026 | Design: use the section 12 palette (deep blue, bright blue, off-white). Style reference is techcrush.pro (neo-brutalist structure), made more premium and data-led. TechCrush's pop colours are not used. |
| 8 Dec 2026 | New items added to the spec: returning-user hooks and share cards (section 3, items 8 to 10), demo mode and one-command setup (section 11), Actions/Blinks and optional mainnet (section 10), design upgrades (section 12). |

Language and framework: **TypeScript**. Next.js (App Router) for UI and API routes, `@solana/web3.js` for Memo transactions, Solana wallet adapter for the stretch scorecard, Solana Actions for Blinks. Exact versions are pinned when the project is scaffolded.


## 16. Task list

Check items off as they ship. Nothing is cut (see decisions log). Deadline: **15 Dec 2026, 23:59 UTC.** Numbers in brackets point to the build order in section 11.

### Foundation
- [x] Spec written and pushed
- [x] CoinGecko test calls, endpoints table updated [1]
- [x] Next.js TypeScript scaffold, palette, base page
- [x] CoinGecko client with throttle and retry
- [x] Short-lived cache (under 24h) and `npm run purge` [2]
- [x] README with Data Policy section (first version)
- [x] Portable git set up, pushing to Hogwartsofweb3/Wissen

### Core engine
- [x] Solana universe filter (onchain liquidity, pool age, volume; exclude stablecoins and wrapped assets) [3]
- [x] Sector bucketing with primary-sector priority [3]
- [x] Rotation Delta (sector share today vs 7 days ago) [4]
- [x] Concentration check (with and without the largest token) [4]
- [x] Scale check / sector index (equal-weight and median 7d return, breadth) [4]
- [x] Config thresholds shown on the page (`/issue` and `/gainers`) [4]
- [x] Forecast record, canonical JSON and SHA-256 hash [5]
- [x] Memo transaction on devnet, dedicated wallet (live devnet stamps verified on-chain 8 Dec) [5]
- [x] Verify page (paste hash, see match against transaction) [5]
- [x] Scorer: Hit / Miss / Open from fresh data [6]
- [x] Scorecard page (token and sector forecasts) [6]

### Content modules
- [x] Top 10 weekly gainers and losers with filters (`/gainers`, `npm run gainers`) [7]
- [x] Click-to-source panel on every number (`SourceDrilldown`) [7]
- [x] AI writing layer and style profile (Claude Messages API + deterministic fallback) [8]
- [x] Number-check script (rejects drafts with unverified figures or "buy" phrasing) [8]
- [x] Human approval screen (`/approval`) [8]
- [x] Weekly note (`/issue` + `/approval`, `npm run draft:weekly`) [9]
- [x] Weekly thesis (bull, bear, invalidation, risk flags; stamped on devnet) [9]
- [x] Two daily altcoin spotlights (`/spotlights`, liquidity + holder + authority checks) [9]
- [x] News stories (`/news`, headline triggers + live price, liquidity, `/insights`) [10]
- [x] Protocol comparison (top 3 in the winning sector, `/issue`) [10]

### Product polish
- [x] Web UI: issue page, scorecard, call detail (`/scorecard/[id]`), spotlights, gainers, news, share, verify, approval [11]
- [x] Live rotation ticker in header (`RotationTicker`) [11]
- [x] Share cards (`/api/card`), weekly digest and X thread export (`/share`) [12]
- [x] Demo mode and one-command setup + serverless `/tmp` cache for live Vercel deploy [12]
- [ ] README screenshots or GIFs, "How CoinGecko API is used", "How Solana is used" [12]
- [x] CoinGecko attribution on every data view
- [x] Deployed live app link (`https://wissen-three.vercel.app/`)

### Stretch
- [x] Solana Actions / Blinks for scored calls (`/actions.json`, `/api/actions/call/[id]`)
- [x] Wallet-connected personal scorecard (`/scorecard` + `/api/wallet/follows`)
- [x] Optional mainnet stamping (LIVE on `mainnet-beta`, 2 verified Mainnet Memo stamps on 9 Dec)

### Submission
- [ ] Demo video, up to 3 minutes, public link
- [ ] Progress posts on X tagging @coingecko_api and @superteam
- [ ] Submission form filled (draft answers ready in `docs/submission.md`)
- [ ] Final secret and data check before the last push
- [ ] Purge all CoinGecko data after winners are announced (22 Dec)

### Open decisions (answer in chat)
- [ ] Liquidity thresholds (proposed: $250k liquidity, 14 days pool age, $25k daily volume)
- [ ] Sector priority order (proposed: DePIN, AI, Payments, RWA, DeFi, Memecoins)
- [x] AI model and key for the writing layer: **Claude** (`ANTHROPIC_API_KEY` in `.env`, default `claude-sonnet-4-5-20250929`; saved to wire live key & optional writing sample later)
- [x] Dedicated devnet wallet (generated locally at `devnet-keypair.json`, gitignored; pubkey `3qgHuSzEu4S1btarM82uvfvm1X6VeTtwJ5EHxT4Qr1Sn`)
- [ ] Hosting for the live app (Vercel proposed)
