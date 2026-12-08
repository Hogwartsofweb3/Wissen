import { describe, expect, it } from "vitest";
import type { ForecastRecord } from "../forecasts/schema";
import { buildWeeklyEmailDigest, buildXThread } from "./digest";

const sampleForecast: ForecastRecord = {
  id: "w-2026-12-08-token-cards",
  hash: "a".repeat(64),
  payload: {
    version: 1,
    kind: "token",
    id: "w-2026-12-08-token-cards",
    createdAt: "2026-12-08T12:00:00.000Z",
    expiresAt: "2026-12-15T12:00:00.000Z",
    horizonDays: 7,
    sector: "RWA",
    tokenId: "collector-crypt",
    symbol: "cards",
    tokenName: "Collector Crypt",
    solanaAddress: "CARDS111111111111111111111111111111111111111",
    direction: "upside",
    entryPriceUsd: 0.12862,
    targetPriceUsd: 0.15177,
    invalidationPriceUsd: 0.11319,
    bullCase: "Leading Solana RWA token inside the winning sector.",
    bearCase: "Broad drawdown risks invalidation.",
    riskFlags: ["High volatility"],
    sources: [{ endpoint: "/coins/markets", fetchedAt: "2026-12-08T12:00:00.000Z" }],
    disclaimer: "Research only, not financial advice.",
  },
  stamp: {
    cluster: "devnet",
    programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
    signature: "3".repeat(88),
    memoText: `wissen:v1|w-2026-12-08-token-cards|${"a".repeat(64)}`,
    signer: "11111111111111111111111111111111",
    stampedAt: "2026-12-08T12:01:00.000Z",
    explorerUrl: `https://explorer.solana.com/tx/${"3".repeat(88)}?cluster=devnet`,
  },
  score: null,
  scoreHistory: [],
};

describe("digest & X thread exporters", () => {
  const summary = { total: 1, stamped: 1, hits: 0, misses: 0, open: 1, hitRatePct: null };

  it("builds a compliant X thread with attribution and disclaimer", () => {
    const tweets = buildXThread({
      rotation: null,
      forecasts: [sampleForecast],
      summary,
      spotlights: null,
      includeHackathonTags: true,
    });
    expect(tweets.length).toBeGreaterThanOrEqual(2);
    const full = tweets.map((t) => t.text).join("\n");
    expect(full).toContain("Data by CoinGecko API");
    expect(full).toContain("Research only, not financial advice");
    expect(full).toContain("CARDS");
  });

  it("builds a markdown weekly email digest with scorecard and proof links", () => {
    const md = buildWeeklyEmailDigest({
      rotation: null,
      forecasts: [sampleForecast],
      summary,
      spotlights: null,
      weeklyNote: null,
    });
    expect(md).toContain("# Wissen Weekly Solana Research");
    expect(md).toContain("Solana Proof");
    expect(md).toContain("Data by CoinGecko API");
  });
});
