import { describe, expect, it } from "vitest";
import { evaluateInvestmentThesis, type ThesisInput } from "./evaluate";

const baseInput: ThesisInput = {
  coinId: "collector-crypt",
  symbol: "cards",
  name: "Collector Crypt",
  assetKind: "solana-protocol",
  sector: "RWA",
  solanaAddress: "CARDS111111111111111111111111111111111111111",
  priceUsd: 0.136,
  marketCapUsd: 115_000_000,
  fdvUsd: 140_000_000,
  circulatingSupply: 820_000_000,
  maxOrTotalSupply: 1_000_000_000,
  change7dPct: -5,
  change30dPct: 12,
  change90dPct: 28,
  solChange30dPct: -8,
  solChange90dPct: -10,
  solanaLiquidityUsd: 1_500_000,
  solanaVolume24hUsd: 650_000,
  poolAgeDays: 180,
  security: {
    gtScore: 82,
    gtVerified: true,
    holderCount: 14000,
    top10HoldersPct: 28,
    mintAuthorityActive: false,
    freezeAuthorityActive: false,
    isHoneypot: false,
    riskFlags: ["No critical onchain authority flags detected"],
  },
  macro: {
    fetchedAt: "2026-12-09T17:00:00.000Z",
    globalStablecoinMcapUsd: 210_000_000_000,
    solanaTvlUsd: 8_500_000_000,
    solanaStablecoinMcapUsd: 11_000_000_000,
    solanaAppRevenue24hUsd: 2_240_000,
    solanaAppRevenue30dUsd: 84_090_000,
    solanaDexVolume24hUsd: 3_100_000_000,
    solanaDexVolume30dUsd: 90_000_000_000,
    sources: [],
  },
  fundamentals: {
    protocolName: "Collector Crypt",
    slug: "collector-crypt",
    fees24hUsd: 210_000,
    fees30dUsd: 6_100_000,
    revenue24hUsd: 190_000,
    revenue30dUsd: 5_710_000,
    annualizedRevenueUsd: 68_520_000,
    sources: [],
  },
};

describe("evaluateInvestmentThesis (5-pillar framework)", () => {
  it("rates a cash-flowing low P/S Solana protocol with clean tokenomics as Strong Fundamentals", () => {
    const res = evaluateInvestmentThesis(baseInput);
    expect(res.psRatio).toBeCloseTo(115_000_000 / 68_520_000, 2);
    expect(res.psRatio!).toBeLessThan(5);
    expect(res.verdict).toBe("Strong Fundamentals");
    expect(res.pillars).toHaveLength(5);
    expect(res.pillars[2].status).toBe("Strong");
    expect(res.disclaimer).toContain("not financial advice");
  });

  it("flags high unlock overhang and honeypot risk as High Risk (Caution)", () => {
    const risky = evaluateInvestmentThesis({
      ...baseInput,
      fdvUsd: 1_000_000_000,
      circulatingSupply: 100_000_000,
      maxOrTotalSupply: 1_000_000_000,
      solanaLiquidityUsd: 10_000,
      solanaVolume24hUsd: 500,
      change30dPct: -40,
      change90dPct: -60,
      fundamentals: null,
      security: {
        ...baseInput.security,
        isHoneypot: true,
        top10HoldersPct: 85,
      },
    });
    expect(risky.verdict).toBe("High Risk (Caution)");
    expect(risky.pillars[4].status).toBe("Caution");
  });
});
