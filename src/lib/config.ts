/**
 * Single source of thresholds and rules (SPEC section 5).
 * Every value here is shown on the public page. Values marked PROPOSED are
 * defaults to confirm in the planning session. Change them here only.
 */

export const SECTORS = [
  "AI",
  "DePIN",
  "Payments",
  "RWA",
  "DeFi",
  "Memecoins",
] as const;
export type Sector = (typeof SECTORS)[number];

/**
 * CoinGecko category ids per sector (confirmed to exist 8 Dec 2026).
 * Order is the PRIMARY-SECTOR PRIORITY: a token that sits in several
 * categories is counted once, under the first sector it matches. PROPOSED.
 */
export const SECTOR_CATEGORIES: Record<Sector, string[]> = {
  DePIN: ["depin"],
  AI: ["artificial-intelligence", "ai-agents"],
  Payments: ["payment-solutions"],
  RWA: ["real-world-assets-rwa"],
  DeFi: ["decentralized-finance-defi"],
  Memecoins: ["solana-meme-coins", "meme-token"],
};

export const SECTOR_PRIORITY: Sector[] = [
  "DePIN",
  "AI",
  "Payments",
  "RWA",
  "DeFi",
  "Memecoins",
];

/** Universe rules. PROPOSED, to confirm. */
export const UNIVERSE = {
  baseCategory: "solana-ecosystem",
  /**
   * Categories whose tokens are never counted: stablecoins, bridged and wrapped
   * copies of other chains' assets. All category ids confirmed 8 Dec 2026.
   */
  excludeCategories: [
    "stablecoins",
    "yield-bearing-stablecoins",
    "bridged-tokens",
    "wrapped-tokens",
    "tokenized-btc",
  ],
  /** Cheap pre-filter before any onchain call: CoinGecko market cap floor. */
  minMarketCapUsd: 1_000_000,
  /** Minimum USD liquidity across the token's Solana pools. */
  minSolanaLiquidityUsd: 250_000,
  /** Minimum 24h volume across Solana pools, USD. */
  minSolanaVolume24hUsd: 25_000,
  /** Minimum age of the token's oldest meaningful Solana pool, in days. */
  minPoolAgeDays: 14,
  /** A pool only counts for the age test if it holds at least this much liquidity. */
  minPoolReserveForAgeUsd: 5_000,
  /** Safety cap on pages fetched per category (250 tokens per page). */
  maxPagesPerCategory: 12,
} as const;


export const RANKING = {
  /** A sector with fewer tokens is shown but flagged "thin" and cannot be named the leader. PROPOSED. */
  minTokensPerSector: 3,
} as const;

export const CACHE = {
  /** Spec: TTL must stay under 24 hours. Hard cap enforced in the cache. */
  ttlSeconds: 15 * 60,
  maxTtlSeconds: 23 * 60 * 60,
  dir: ".cache/coingecko",
} as const;

export const COINGECKO = {
  baseUrl: "https://pro-api.coingecko.com/api/v3",
  /** Analyst plan is 500 RPM. Stay well below it. */
  minIntervalMs: 150,
  maxRetries: 4,
  attribution: "Data by CoinGecko API",
  attributionUrl: "https://www.coingecko.com/en/api",
} as const;
