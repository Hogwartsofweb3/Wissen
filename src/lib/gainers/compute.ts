import { UNIVERSE, type Sector } from "../config";
import type { Thresholds } from "../universe/filters";

export type GainerCandidate = {
  id: string;
  symbol: string;
  name: string;
  address: string;
  sector: Sector;
  priceUsd: number;
  marketCapUsd: number;
  solanaLiquidityUsd: number;
  solanaVolume24hUsd: number;
  poolAgeDays: number;
  change7dPct: number;
  change24hPct: number | null;
};

export type GainersLosersReport = {
  limit: number;
  eligibleCount: number;
  filteredOutCount: number;
  thresholds: Thresholds & { minMarketCapUsd: number };
  topGainers: GainerCandidate[];
  topLosers: GainerCandidate[];
};

/**
 * Pure deterministic selection of Top N weekly gainers and losers (SPEC Section 3.5).
 *
 * Applies the exact same liquidity, volume, pool-age and market-cap thresholds
 * from config.ts so illiquid junk can never appear on the leaderboard.
 */
export function computeGainersLosers(
  candidates: GainerCandidate[],
  opts: {
    limit?: number;
    thresholds?: Thresholds & { minMarketCapUsd: number };
  } = {},
): GainersLosersReport {
  const limit = opts.limit ?? 10;
  const th = opts.thresholds ?? {
    minMarketCapUsd: UNIVERSE.minMarketCapUsd,
    minSolanaLiquidityUsd: UNIVERSE.minSolanaLiquidityUsd,
    minSolanaVolume24hUsd: UNIVERSE.minSolanaVolume24hUsd,
    minPoolAgeDays: UNIVERSE.minPoolAgeDays,
    minPoolReserveForAgeUsd: UNIVERSE.minPoolReserveForAgeUsd,
  };

  const eligible = candidates.filter(
    (c) =>
      Number.isFinite(c.change7dPct) &&
      c.priceUsd > 0 &&
      c.marketCapUsd >= th.minMarketCapUsd &&
      c.solanaLiquidityUsd >= th.minSolanaLiquidityUsd &&
      c.solanaVolume24hUsd >= th.minSolanaVolume24hUsd &&
      c.poolAgeDays >= th.minPoolAgeDays,
  );

  const byDesc = [...eligible].sort((a, b) => b.change7dPct - a.change7dPct);
  const byAsc = [...eligible].sort((a, b) => a.change7dPct - b.change7dPct);

  // If fewer than 2*limit tokens exist, ensure no overlap between gainers and losers
  const half = Math.min(limit, Math.floor(eligible.length / 2) || limit);
  const topGainers = byDesc.slice(0, eligible.length >= limit * 2 ? limit : half);
  const gainerIds = new Set(topGainers.map((g) => g.id));
  const topLosers = byAsc.filter((c) => !gainerIds.has(c.id)).slice(0, limit);

  return {
    limit,
    eligibleCount: eligible.length,
    filteredOutCount: candidates.length - eligible.length,
    thresholds: th,
    topGainers,
    topLosers,
  };
}
