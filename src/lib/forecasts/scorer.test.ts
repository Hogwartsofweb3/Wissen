import { describe, expect, it } from "vitest";
import { computeRotation } from "../rotation/compute";
import type { SectorForecastPayload, TokenForecastPayload } from "./schema";
import { evaluateSectorForecast, evaluateTokenForecast } from "./scorer";

const src = [{ endpoint: "/coins/markets", fetchedAt: "2026-12-10T12:00:00.000Z" }];

const tokenPayload: TokenForecastPayload = {
  version: 1,
  kind: "token",
  id: "w-2026-12-08-sol-test",
  createdAt: "2026-12-08T00:00:00.000Z",
  expiresAt: "2026-12-15T00:00:00.000Z",
  horizonDays: 7,
  sector: "DeFi",
  tokenId: "jupiter-exchange-solana",
  symbol: "jup",
  tokenName: "Jupiter",
  solanaAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  direction: "upside",
  entryPriceUsd: 10,
  targetPriceUsd: 12,
  invalidationPriceUsd: 8,
  bullCase: "Strong volume and protocol fee share across Solana DEX routers.",
  bearCase: "Liquidity rotation away from DeFi compresses token valuation.",
  riskFlags: ["Market drawdown risk"],
  sources: src,
  disclaimer: "Research only, not financial advice.",
};

describe("evaluateTokenForecast", () => {
  it("grades Open while between invalidation and target before expiry", () => {
    const score = evaluateTokenForecast(tokenPayload, {
      currentPriceUsd: 10.5,
      now: new Date("2026-12-10T00:00:00Z"),
      sources: src,
    });
    expect(score.status).toBe("Open");
    expect(score.returnPct).toBeCloseTo(5, 5);
  });

  it("grades Hit when target is reached before invalidation", () => {
    const score = evaluateTokenForecast(tokenPayload, {
      currentPriceUsd: 11.2,
      history: [
        { timestampMs: Date.parse("2026-12-09T00:00:00Z"), priceUsd: 12.1 },
        { timestampMs: Date.parse("2026-12-10T00:00:00Z"), priceUsd: 7.5 }, // happened AFTER target hit
      ],
      now: new Date("2026-12-10T12:00:00Z"),
      sources: src,
    });
    expect(score.status).toBe("Hit");
  });

  it("grades Miss when invalidation is breached first", () => {
    const score = evaluateTokenForecast(tokenPayload, {
      currentPriceUsd: 13.0,
      history: [
        { timestampMs: Date.parse("2026-12-09T00:00:00Z"), priceUsd: 7.9 }, // invalidated first
        { timestampMs: Date.parse("2026-12-10T00:00:00Z"), priceUsd: 13.0 },
      ],
      now: new Date("2026-12-10T12:00:00Z"),
      sources: src,
    });
    expect(score.status).toBe("Miss");
  });

  it("grades Miss on expiry if neither barrier was touched", () => {
    const score = evaluateTokenForecast(tokenPayload, {
      currentPriceUsd: 11.5,
      now: new Date("2026-12-16T00:00:00Z"),
      sources: src,
    });
    expect(score.status).toBe("Miss");
    expect(score.reason).toMatch(/expired/i);
  });
});

describe("evaluateSectorForecast", () => {
  const sectorPayload: SectorForecastPayload = {
    version: 1,
    kind: "sector",
    id: "w-2026-12-08-rwa",
    createdAt: "2026-12-08T00:00:00.000Z",
    expiresAt: "2026-12-15T00:00:00.000Z",
    horizonDays: 7,
    sector: "RWA",
    expectedDirection: "gain",
    baselineSharePct: 13.6,
    targetDeltaPp: 0.5,
    rationale: "Tokenized equities held value during market drawdown, expanding Solana RWA share.",
    invalidationNote: "RWA 7d Rotation Delta falls below +0.50pp at horizon.",
    sources: src,
    disclaimer: "Research only, not financial advice.",
  };

  const report = computeRotation(
    [
      { id: "r1", symbol: "r1", sector: "RWA", mcapNow: 200, mcap7d: 100, priceNow: 2, price7d: 1 },
      { id: "r2", symbol: "r2", sector: "RWA", mcapNow: 100, mcap7d: 100, priceNow: 1, price7d: 1 },
      { id: "r3", symbol: "r3", sector: "RWA", mcapNow: 100, mcap7d: 100, priceNow: 1, price7d: 1 },
      { id: "d1", symbol: "d1", sector: "DeFi", mcapNow: 600, mcap7d: 700, priceNow: 6, price7d: 7 },
    ],
    1,
  );

  it("stays Open prior to expiresAt", () => {
    const s = evaluateSectorForecast(sectorPayload, {
      report,
      now: new Date("2026-12-10T00:00:00Z"),
      sources: src,
    });
    expect(s.status).toBe("Open");
    expect(s.actualDeltaPp).toBeCloseTo(10, 4);
  });

  it("grades Hit after expiresAt when Rotation Delta meets target", () => {
    const s = evaluateSectorForecast(sectorPayload, {
      report,
      now: new Date("2026-12-15T01:00:00Z"),
      sources: src,
    });
    expect(s.status).toBe("Hit");
  });
});
