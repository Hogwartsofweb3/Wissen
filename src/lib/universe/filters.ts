import { SECTORS, SECTOR_CATEGORIES, SECTOR_PRIORITY, UNIVERSE, type Sector } from "../config";

export type ExclusionReason =
  | "no_solana_address"
  | "excluded_category"
  | "below_market_cap_floor"
  | "no_onchain_data"
  | "low_solana_liquidity"
  | "low_solana_volume"
  | "pool_too_new"
  | "no_sector";

export type Thresholds = {
  minSolanaLiquidityUsd: number;
  minSolanaVolume24hUsd: number;
  minPoolAgeDays: number;
  minPoolReserveForAgeUsd: number;
};

export const defaultThresholds: Thresholds = {
  minSolanaLiquidityUsd: UNIVERSE.minSolanaLiquidityUsd,
  minSolanaVolume24hUsd: UNIVERSE.minSolanaVolume24hUsd,
  minPoolAgeDays: UNIVERSE.minPoolAgeDays,
  minPoolReserveForAgeUsd: UNIVERSE.minPoolReserveForAgeUsd,
};

/** Liquidity and volume test on onchain data. Returns null when the token passes. */
export function onchainReason(
  t: { liquidityUsd: number; volume24hUsd: number } | null,
  th: Thresholds = defaultThresholds,
): ExclusionReason | null {
  if (!t) return "no_onchain_data";
  if (t.liquidityUsd < th.minSolanaLiquidityUsd) return "low_solana_liquidity";
  if (t.volume24hUsd < th.minSolanaVolume24hUsd) return "low_solana_volume";
  return null;
}

/** Age in days of the oldest pool that holds a meaningful amount of liquidity. */
export function poolAgeDays(
  pools: { createdAt: string; reserveUsd: number }[],
  now: Date,
  th: Thresholds = defaultThresholds,
): number | null {
  const times = pools
    .filter((p) => p.reserveUsd >= th.minPoolReserveForAgeUsd)
    .map((p) => Date.parse(p.createdAt))
    .filter((t) => Number.isFinite(t));
  if (!times.length) return null;
  return (now.getTime() - Math.min(...times)) / 86_400_000;
}

export function poolAgeReason(age: number | null, th: Thresholds = defaultThresholds): ExclusionReason | null {
  if (age === null) return "no_onchain_data";
  return age < th.minPoolAgeDays ? "pool_too_new" : null;
}

/**
 * One sector per token (SPEC section 5): the first sector in priority order
 * whose categories contain the token.
 */
export function assignSector(
  categoryIds: Set<string>,
  priority: Sector[] = SECTOR_PRIORITY,
  categories: Record<Sector, string[]> = SECTOR_CATEGORIES,
): Sector | null {
  for (const s of priority) {
    if (categories[s].some((c) => categoryIds.has(c))) return s;
  }
  return null;
}

export const isSector = (s: string): s is Sector => (SECTORS as readonly string[]).includes(s);
