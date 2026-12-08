import { describe, expect, it } from "vitest";
import { assignSector, onchainReason, poolAgeDays, poolAgeReason, defaultThresholds } from "./filters";

describe("universe filters", () => {
  it("assigns one sector by priority order", () => {
    // In both AI and DeFi categories: AI comes first in the priority order.
    expect(assignSector(new Set(["artificial-intelligence", "decentralized-finance-defi"]))).toBe("AI");
    // DePIN outranks AI.
    expect(assignSector(new Set(["depin", "ai-agents"]))).toBe("DePIN");
    expect(assignSector(new Set(["meme-token"]))).toBe("Memecoins");
    expect(assignSector(new Set(["layer-1"]))).toBeNull();
  });

  it("excludes thin liquidity and volume", () => {
    expect(onchainReason(null)).toBe("no_onchain_data");
    expect(onchainReason({ liquidityUsd: 66_000, volume24hUsd: 5_000_000 })).toBe("low_solana_liquidity");
    expect(onchainReason({ liquidityUsd: 5_000_000, volume24hUsd: 100 })).toBe("low_solana_volume");
    expect(onchainReason({ liquidityUsd: 5_000_000, volume24hUsd: 500_000 })).toBeNull();
  });

  it("measures pool age from meaningful pools only", () => {
    const now = new Date("2026-12-08T00:00:00Z");
    const age = poolAgeDays(
      [
        { createdAt: "2026-12-07T00:00:00Z", reserveUsd: 1_000_000 }, // 1 day, big
        { createdAt: "2026-01-01T00:00:00Z", reserveUsd: 100 }, // old dust pool, ignored
      ],
      now,
    );
    expect(age).toBeCloseTo(1, 3);
    expect(poolAgeReason(age)).toBe("pool_too_new");
    expect(poolAgeReason(20)).toBeNull();
    expect(poolAgeDays([{ createdAt: "2026-01-01T00:00:00Z", reserveUsd: 10 }], now)).toBeNull();
    expect(defaultThresholds.minPoolAgeDays).toBe(14);
  });
});
