import { describe, expect, it } from "vitest";
import { computeRotation, nearestPoint, type RotationToken } from "./compute";

const tok = (id: string, sector: RotationToken["sector"], now: number, then: number, pNow = 1, pThen = 1): RotationToken => ({
  id,
  symbol: id,
  sector,
  mcapNow: now,
  mcap7d: then,
  priceNow: pNow,
  price7d: pThen,
});

describe("computeRotation", () => {
  const tokens = [
    tok("a1", "AI", 300, 100, 3, 1),
    tok("a2", "AI", 100, 100, 1, 1),
    tok("d1", "DePIN", 100, 100, 1, 1),
    tok("m1", "Memecoins", 500, 700, 5, 7),
  ];
  const r = computeRotation(tokens, 1);
  const by = (s: string) => r.sectors.find((x) => x.sector === s)!;

  it("shares sum to 100 and deltas sum to 0", () => {
    expect(r.sectors.reduce((a, s) => a + s.shareNowPct, 0)).toBeCloseTo(100, 6);
    expect(r.sectors.reduce((a, s) => a + s.deltaPp, 0)).toBeCloseTo(0, 6);
  });

  it("computes the Rotation Delta in percentage points", () => {
    // AI: now 400/1000 = 40%, then 200/1000 = 20%
    expect(by("AI").shareNowPct).toBeCloseTo(40, 6);
    expect(by("AI").shareThenPct).toBeCloseTo(20, 6);
    expect(by("AI").deltaPp).toBeCloseTo(20, 6);
    expect(by("Memecoins").deltaPp).toBeCloseTo(50 - 70, 6);
  });

  it("ranks sectors and names the leader", () => {
    expect(r.leader).toBe("AI");
    expect(r.sectors[0].sector).toBe("AI");
  });

  it("shows the change without the largest token", () => {
    // Remove a1 (largest AI token). AI: now 100/700, then 100/900.
    expect(by("AI").largest?.id).toBe("a1");
    expect(by("AI").deltaExLargestPp).toBeCloseTo((100 / 700) * 100 - (100 / 900) * 100, 6);
    // A single-token sector has no with/without comparison.
    expect(by("DePIN").deltaExLargestPp).toBeNull();
  });

  it("builds the scale check from price returns, not market cap", () => {
    expect(by("AI").indexEqualWeightPct).toBeCloseTo((200 + 0) / 2, 6); // +200% and 0%
    expect(by("AI").breadthUpPct).toBeCloseTo(50, 6);
    expect(by("Memecoins").indexEqualWeightPct).toBeCloseTo((5 / 7 - 1) * 100, 6);
  });

  it("flags thin sectors and never names one the leader", () => {
    const thinLeader = computeRotation(
      [
        tok("x1", "Payments", 900, 100), // huge gain but a single token
        tok("y1", "DeFi", 100, 500),
        tok("y2", "DeFi", 100, 100),
        tok("y3", "DeFi", 100, 100),
      ],
      3,
    );
    const pay = thinLeader.sectors.find((s) => s.sector === "Payments")!;
    expect(pay.thin).toBe(true);
    expect(thinLeader.leader).not.toBe("Payments");
    expect(thinLeader.leader).toBe("DeFi");
  });

  it("handles an empty universe", () => {
    const e = computeRotation([]);
    expect(e.leader).toBeNull();
    expect(e.sectors.every((s) => s.shareNowPct === 0)).toBe(true);
  });
});

describe("nearestPoint", () => {
  it("picks the closest timestamp", () => {
    const s: [number, number][] = [[0, 1], [1000, 2], [2000, 3]];
    expect(nearestPoint(s, 1100)).toEqual([1000, 2]);
    expect(nearestPoint([], 5)).toBeNull();
  });
});
