import { describe, expect, it } from "vitest";
import { evaluateRetentionConviction, getIsoWeekWindow, type ConvictionCandidate } from "./schedule";

const strongIncumbent: ConvictionCandidate = {
  coinId: "collector-crypt",
  symbol: "CARDS",
  name: "Collector Crypt",
  scoreOutOf5: 4.5,
  verdict: "Strong Fundamentals",
  revenue30dUsd: 5_710_000,
  psRatio: 3.4,
  solanaLiquidityUsd: 2_200_000,
  change7dPct: 12.4,
  relativeStrengthVsSolPct: 18.2,
  riskPillarStatus: "Strong",
  isHoneypot: false,
};

describe("weekly investment thesis schedule", () => {
  it("computes UTC Monday-to-Sunday ISO week windows and Monday 00:00 UTC refresh boundary", () => {
    const sun = getIsoWeekWindow(new Date("2026-12-13T18:00:00Z"));
    expect(sun.weekKey).toBe("2026-W50");
    expect(sun.weekStartIso).toBe("2026-12-07");
    expect(sun.weekEndIso).toBe("2026-12-13");
    expect(sun.nextRefreshIso).toBe("2026-12-14T00:00:00Z");

    const mon = getIsoWeekWindow(new Date("2026-12-14T00:05:00Z"));
    expect(mon.weekKey).toBe("2026-W51");
    expect(mon.weekStartIso).toBe("2026-12-14");
    expect(mon.nextRefreshIso).toBe("2026-12-21T00:00:00Z");
  });

  it("retains last week's token ONLY when all 4 high-conviction gates pass", () => {
    const res = evaluateRetentionConviction(strongIncumbent, 4.0);
    expect(res.shouldRetain).toBe(true);
    expect(res.passedCount).toBe(4);
    expect(res.checks).toHaveLength(4);
  });

  it("rotates to a new token if even one high-conviction gate fails", () => {
    // Challenger closes the score gap (lead < 0.25)
    const closeRace = evaluateRetentionConviction(strongIncumbent, 4.4);
    expect(closeRace.shouldRetain).toBe(false);
    expect(closeRace.passedCount).toBe(3);

    // Negative 7-day momentum fails Stock & Flow gate
    const fading = evaluateRetentionConviction({ ...strongIncumbent, change7dPct: -4.2 }, 3.8);
    expect(fading.shouldRetain).toBe(false);
    expect(fading.passedCount).toBe(3);

    // Risk pillar Caution fails Safety gate
    const risky = evaluateRetentionConviction({ ...strongIncumbent, riskPillarStatus: "Caution" }, 3.8);
    expect(risky.shouldRetain).toBe(false);
    expect(risky.passedCount).toBe(3);
  });
});
