import { describe, expect, it } from "vitest";
import { computeGainersLosers, type GainerCandidate } from "./compute";

const make = (id: string, change7dPct: number, overrides: Partial<GainerCandidate> = {}): GainerCandidate => ({
  id,
  symbol: id,
  name: id.toUpperCase(),
  address: "So11111111111111111111111111111111111111112",
  sector: "DeFi",
  priceUsd: 1,
  marketCapUsd: 50_000_000,
  solanaLiquidityUsd: 1_000_000,
  solanaVolume24hUsd: 250_000,
  poolAgeDays: 90,
  change7dPct,
  change24hPct: 0,
  ...overrides,
});

describe("computeGainersLosers", () => {
  it("filters out illiquid, low-volume, low-mcap, and newly-created pool junk", () => {
    const items = [
      make("good-up", 42),
      make("good-down", -31),
      make("thin-liq", 500, { solanaLiquidityUsd: 10_000 }),
      make("thin-vol", 400, { solanaVolume24hUsd: 500 }),
      make("new-pool", 300, { poolAgeDays: 2 }),
      make("micro-cap", 250, { marketCapUsd: 100_000 }),
    ];

    const res = computeGainersLosers(items, { limit: 10 });
    expect(res.eligibleCount).toBe(2);
    expect(res.filteredOutCount).toBe(4);
    expect(res.topGainers.map((x) => x.id)).toEqual(["good-up"]);
    expect(res.topLosers.map((x) => x.id)).toEqual(["good-down"]);
  });

  it("ranks up to 10 gainers descending and 10 losers ascending without overlap", () => {
    const items = Array.from({ length: 24 }, (_, i) => make(`t${i}`, i * 5 - 50));
    const res = computeGainersLosers(items, { limit: 10 });
    expect(res.topGainers).toHaveLength(10);
    expect(res.topLosers).toHaveLength(10);
    expect(res.topGainers[0].change7dPct).toBe(65);
    expect(res.topLosers[0].change7dPct).toBe(-50);
    const gIds = new Set(res.topGainers.map((x) => x.id));
    expect(res.topLosers.some((x) => gIds.has(x.id))).toBe(false);
  });
});
