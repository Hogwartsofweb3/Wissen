import { marketsByIds, topGainersLosers } from "../coingecko/endpoints";
import { SourceLog, type SourceSummary } from "../coingecko/sources";
import { buildUniverse } from "../universe/build";
import { chunk } from "../util";
import { computeGainersLosers, type GainerCandidate, type GainersLosersReport } from "./compute";

export type GainersLosersResult = {
  generatedAt: string;
  report: GainersLosersReport;
  /** IDs also flagged on CoinGecko's global /coins/top_gainers_losers (7d) feed. */
  globalFeedMatches: string[];
  /** Transparency counts showing how much illiquid/new/multichain noise was blocked. */
  screenedCount?: number;
  noiseBlockedCount?: number;
  excludedBreakdown?: Record<string, number>;
  sources: SourceSummary[];
};

/**
 * Builds the filtered Top 10 weekly Solana gainers & losers (SPEC Step 7).
 * Uses the verified Solana universe (already screened for liquidity, volume & pool age),
 * pulls fresh 7d price performance from /coins/markets, and cross-references CoinGecko's
 * /coins/top_gainers_losers feed.
 */
export async function buildGainersLosers(opts: {
  limit?: number;
  maxPages?: number;
  log?: (msg: string) => void;
} = {}): Promise<GainersLosersResult> {
  const say = opts.log ?? (() => undefined);
  const universe = await buildUniverse({ maxPages: opts.maxPages, log: say });
  const sources = new SourceLog();

  say(`Fetching 7d market performance for ${universe.tokens.length} verified Solana tokens...`);
  const perfById = new Map<string, { priceUsd: number; change7d: number; change24h: number | null }>();
  for (const group of chunk(universe.tokens.map((t) => t.id), 100)) {
    const mkt = await marketsByIds(group, 15 * 60);
    sources.add(mkt.source);
    for (const row of mkt.data) {
      if (typeof row.price_change_percentage_7d_in_currency === "number") {
        perfById.set(row.id, {
          priceUsd: row.current_price,
          change7d: row.price_change_percentage_7d_in_currency,
          change24h:
            typeof row.price_change_percentage_24h_in_currency === "number"
              ? row.price_change_percentage_24h_in_currency
              : null,
        });
      }
    }
  }

  // Cross-reference CoinGecko's global 7d top gainers & losers feed
  const globalFeed = await topGainersLosers("7d");
  sources.add(globalFeed.source);
  const globalIds = new Set([
    ...globalFeed.data.top_gainers.map((r) => r.id),
    ...globalFeed.data.top_losers.map((r) => r.id),
  ]);

  const candidates: GainerCandidate[] = [];
  for (const u of universe.tokens) {
    const perf = perfById.get(u.id);
    if (!perf) continue;
    candidates.push({
      id: u.id,
      symbol: u.symbol,
      name: u.name,
      address: u.address,
      sector: u.sector,
      priceUsd: perf.priceUsd,
      marketCapUsd: u.marketCapUsd,
      solanaLiquidityUsd: u.solanaLiquidityUsd,
      solanaVolume24hUsd: u.solanaVolume24hUsd,
      poolAgeDays: u.poolAgeDays,
      change7dPct: perf.change7d,
      change24hPct: perf.change24h,
    });
  }

  const report = computeGainersLosers(candidates, {
    limit: opts.limit ?? 10,
    thresholds: universe.thresholds,
  });

  const globalFeedMatches = [...report.topGainers, ...report.topLosers]
    .filter((t) => globalIds.has(t.id))
    .map((t) => t.id);

  // Merge universe sources + gainers sources cleanly
  const mergedSources = [...universe.sources];
  for (const s of sources.summary()) {
    if (!mergedSources.some((m) => m.endpoint === s.endpoint)) mergedSources.push(s);
  }

  const noiseBlockedCount = Object.values(universe.excluded).reduce((a, b) => a + b, 0);

  return {
    generatedAt: new Date().toISOString(),
    report,
    globalFeedMatches,
    screenedCount: universe.stages.ecosystem,
    noiseBlockedCount,
    excludedBreakdown: universe.excluded,
    sources: mergedSources,
  };
}
