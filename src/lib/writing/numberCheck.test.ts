import { describe, expect, it } from "vitest";
import { verifyDraftNumbers } from "./numberCheck";

const sampleJson = {
  generatedAt: "2026-12-08T20:44:37.000Z",
  forecastId: "w-2026-12-08-sector-rwa",
  report: {
    tokenCount: 86,
    trackedMcapNowUsd: 6_601_200_000,
    trackedMcap7dUsd: 7_690_000_000,
    leader: "RWA",
    sectors: [
      {
        sector: "RWA",
        tokenCount: 29,
        mcapNowUsd: 898_540_000,
        shareNowPct: 13.61,
        shareThenPct: 12.9,
        deltaPp: 0.71,
        deltaExLargestPp: 0.71,
        indexEqualWeightPct: -4.72,
        breadthUpPct: 24.1,
      },
      {
        sector: "DeFi",
        tokenCount: 13,
        mcapNowUsd: 3_380_000_000,
        deltaPp: -0.75,
      },
    ],
  },
};

describe("verifyDraftNumbers (hard number-check gate)", () => {
  it("passes when every figure matches the structured JSON within rounding precision", () => {
    const draft =
      "Across 86 tracked Solana tokens ($6.60B total market cap, down from $7.69B over 7d), RWA led rotation with +0.71pp to reach 13.6% share ($898.5M across 29 tokens). Even though the equal-weight RWA index fell 4.7% and only 24% of names rose, DeFi slipped -0.75pp ($3.38B). Reference w-2026-12-08-sector-rwa logged on 2026-12-08. Research only, not financial advice.";
    const res = verifyDraftNumbers(draft, sampleJson);
    expect(res.rejected).toEqual([]);
    expect(res.complianceViolations).toEqual([]);
    expect(res.passed).toBe(true);
    expect(res.checkedCount).toBeGreaterThanOrEqual(9);
  });

  it("rejects any hallucinated number not present in the JSON", () => {
    const draft = "RWA gained +0.71pp to $898.5M, and analysts expect a 35% surge next week across 29 tokens.";
    const res = verifyDraftNumbers(draft, sampleJson);
    expect(res.passed).toBe(false);
    expect(res.rejected.map((r) => r.raw)).toEqual(["35%"]);
  });

  it("rejects sign flips when prose writes an explicit '+' for a negative JSON figure", () => {
    const draft = "DeFi gained +0.75pp this week across 13 tokens.";
    const res = verifyDraftNumbers(draft, sampleJson);
    expect(res.passed).toBe(false);
    expect(res.rejected.map((r) => r.raw)).toEqual(["+0.75pp"]);
  });

  it("rejects slightly fudged figures outside printed rounding tolerance", () => {
    const draft = "RWA holds $905.0M across 29 tokens.";
    const res = verifyDraftNumbers(draft, sampleJson);
    expect(res.passed).toBe(false);
    expect(res.rejected.map((r) => r.raw)).toEqual(["$905.0M"]);
  });

  it("rejects directive 'buy' language per SPEC Section 9", () => {
    const draft = "RWA gained +0.71pp across 29 tokens. This is a strong buy now.";
    const res = verifyDraftNumbers(draft, sampleJson);
    expect(res.passed).toBe(false);
    expect(res.complianceViolations.length).toBeGreaterThan(0);
  });
});
