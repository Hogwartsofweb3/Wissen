import { describe, expect, it } from "vitest";
import type { UniverseToken } from "../universe/build";
import { buildSecuritySummary, selectTopSectorTokens } from "./comparison";
import { matchHeadlineToCoin } from "./newsStories";
import { buildSpotlightCatalysts, pickDailySpotlightCandidates } from "./spotlights";

const uni = (id: string, sector: UniverseToken["sector"], mcap: number, liq = 1_000_000): UniverseToken => ({
  id,
  symbol: id,
  name: id.toUpperCase(),
  address: `Addr${id}111111111111111111111111111`,
  sector,
  marketCapUsd: mcap,
  solanaLiquidityUsd: liq,
  solanaVolume24hUsd: 200_000,
  poolAgeDays: 120,
});

describe("protocol comparison helpers", () => {
  it("selects top 3 tokens by market cap inside the winning sector", () => {
    const tokens = [
      { id: "a", sector: "RWA" as const, mcapNow: 50 },
      { id: "b", sector: "RWA" as const, mcapNow: 300 },
      { id: "c", sector: "DeFi" as const, mcapNow: 900 },
      { id: "d", sector: "RWA" as const, mcapNow: 200 },
      { id: "e", sector: "RWA" as const, mcapNow: 100 },
    ];
    expect(selectTopSectorTokens(tokens, "RWA", 3).map((t) => t.id)).toEqual(["b", "d", "e"]);
  });

  it("summarizes onchain authority and top-10 holder concentration flags", () => {
    const sec = buildSecuritySummary(
      {
        address: "x",
        name: "Test",
        symbol: "TST",
        coingecko_coin_id: "test",
        gt_score: 48,
        gt_verified: true,
        holders: { count: 4200 },
        mint_authority: "ActivePubkey",
        freeze_authority: "no",
        is_honeypot: false,
      },
      {
        holders: [
          { percentage: "35.5" },
          { percentage: "20.0" },
        ],
      },
    );
    expect(sec.mintAuthorityActive).toBe(true);
    expect(sec.freezeAuthorityActive).toBe(false);
    expect(sec.top10HoldersPct).toBeCloseTo(55.5, 2);
    expect(sec.riskFlags.some((f) => /Mint authority/i.test(f))).toBe(true);
    expect(sec.riskFlags.some((f) => /High holder concentration/i.test(f))).toBe(true);
    expect(sec.riskFlags.some((f) => /GT score/i.test(f))).toBe(true);
  });
});

describe("daily spotlight picker", () => {
  it("picks 2 spotlights across the top 2 leading sectors while skipping excluded IDs", () => {
    const tokens = [
      uni("rwa-1", "RWA", 100),
      uni("rwa-2", "RWA", 90),
      uni("meme-1", "Memecoins", 200),
      uni("meme-2", "Memecoins", 150),
    ];
    const perf = new Map([
      ["rwa-1", 20],
      ["rwa-2", 8],
      ["meme-1", -5],
      ["meme-2", 18],
    ]);
    const picked = pickDailySpotlightCandidates(tokens, perf, ["RWA", "Memecoins"], new Set(["rwa-1"]));
    expect(picked.map((p) => p.id)).toEqual(["rwa-2", "meme-2"]);
  });

  it("builds honest 'key things to know' when no CoinGecko news or insights exist", () => {
    const sec = buildSecuritySummary(null, { holders: [{ percentage: "62.4" }] });
    const cat = buildSpotlightCatalysts({
      tok: uni("cards", "RWA", 20_000_000, 1_500_000),
      change7dPct: 18.4,
      change24hPct: 4.2,
      marketCapUsd: 20_000_000,
      security: sec,
      description: "Collector Crypt tokenizes graded trading cards on Solana.",
      newsItems: [],
      insightItems: [],
    });
    expect(cat.hasAnnouncement).toBe(false);
    expect(cat.headline).toContain("No project announcement explains the move");
    expect(cat.bullets.length).toBe(3);
    expect(cat.riskSummary).toContain("62.4%");
    expect(cat.whatItIs).toContain("Collector Crypt");
  });

  it("uses CoinGecko news & insights as catalysts when available", () => {
    const sec = buildSecuritySummary(null, null);
    const cat = buildSpotlightCatalysts({
      tok: uni("zeta", "DeFi", 50_000_000, 2_000_000),
      change7dPct: 42.0,
      change24hPct: 12.5,
      marketCapUsd: 50_000_000,
      security: sec,
      newsItems: [
        {
          title: "ZetaChain approves 1:1 migration to Solana",
          url: "https://example.com/zeta",
          author: null,
          posted_at: "2026-12-09T00:00:00Z",
          type: "news",
          source_name: "CoinDesk",
          related_coin_ids: ["zeta"],
        },
      ],
      insightItems: [],
    });
    expect(cat.hasAnnouncement).toBe(true);
    expect(cat.headline).toBe("Key catalysts driving the move:");
    expect(cat.newsLinks).toHaveLength(1);
    expect(cat.bullets[0]).toContain("ZetaChain approves 1:1 migration");
  });
});

describe("news headline matcher", () => {
  it("matches related_coin_ids first, then Solana title mentions", () => {
    const map = new Map([["bonk", uni("bonk", "Memecoins", 150)]]);
    expect(
      matchHeadlineToCoin(
        {
          title: "Random headline",
          url: "https://x",
          author: null,
          posted_at: "2026-12-08T00:00:00Z",
          type: "news",
          source_name: "Test",
          related_coin_ids: ["bonk"],
        },
        map,
      ),
    ).toBe("bonk");

    expect(
      matchHeadlineToCoin(
        {
          title: "Solana DEX volume tops weekly charts",
          url: "https://y",
          author: null,
          posted_at: "2026-12-08T00:00:00Z",
          type: "news",
          source_name: "Test",
          related_coin_ids: [],
        },
        map,
      ),
    ).toBe("solana");
  });
});
