import { RANKING, SECTORS, type Sector } from "../config";

export type RotationToken = {
  id: string;
  symbol: string;
  sector: Sector;
  mcapNow: number;
  mcap7d: number;
  priceNow: number;
  price7d: number;
  /** Optional 7 daily market-cap snapshots (day -6 .. today) for sector sparklines. */
  mcapSeries7d?: number[];
};

export type SectorRotation = {
  sector: Sector;
  tokenCount: number;
  /** True when the sector has too few tokens to rank (see RANKING.minTokensPerSector). */
  thin: boolean;
  mcapNowUsd: number;
  mcap7dUsd: number;
  /** Share of tracked Solana market cap, in percent. */
  shareNowPct: number;
  shareThenPct: number;
  /** Rotation Delta: shareNow minus share 7 days ago, in percentage points. */
  deltaPp: number;
  largest: { id: string; symbol: string; shareOfSectorPct: number } | null;
  /** Rotation Delta recomputed with the sector's largest token removed from the universe. Null if the sector has one token or none. */
  deltaExLargestPp: number | null;
  /** Scale check: equal-weighted average 7d price return of the sector's tokens, in percent. */
  indexEqualWeightPct: number;
  indexMedianPct: number;
  /** Share of tokens whose price is up over 7 days, in percent. */
  breadthUpPct: number;
  /** 7-day daily sector market-share percentage series (day -6 .. today) for inline sparklines. */
  trend7dPct?: number[];
  /** Last 48-hour market-share change (percentage points). */
  momentum48hPp?: number | null;
  /** Plain-English short-term velocity relative to the 7-day trend. */
  momentumLabel?: "Accelerating" | "Steady" | "Cooling";
};

export type RotationReport = {
  tokenCount: number;
  trackedMcapNowUsd: number;
  trackedMcap7dUsd: number;
  /** Sector with the highest Rotation Delta, or null when nothing is tracked. */
  leader: Sector | null;
  sectors: SectorRotation[];
};

type Totals = { now: Map<Sector, number>; then: Map<Sector, number>; totalNow: number; totalThen: number };

function totals(tokens: RotationToken[]): Totals {
  const now = new Map<Sector, number>();
  const then = new Map<Sector, number>();
  let totalNow = 0;
  let totalThen = 0;
  for (const t of tokens) {
    now.set(t.sector, (now.get(t.sector) ?? 0) + t.mcapNow);
    then.set(t.sector, (then.get(t.sector) ?? 0) + t.mcap7d);
    totalNow += t.mcapNow;
    totalThen += t.mcap7d;
  }
  return { now, then, totalNow, totalThen };
}

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);

function deltaFor(sector: Sector, tokens: RotationToken[]): number {
  const t = totals(tokens);
  return pct(t.now.get(sector) ?? 0, t.totalNow) - pct(t.then.get(sector) ?? 0, t.totalThen);
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Pure maths: every figure comes from the input tokens.
 * Tokens must already be on a common footing (same universe both days).
 */
export function computeRotation(tokens: RotationToken[], minTokens: number = RANKING.minTokensPerSector): RotationReport {
  const t = totals(tokens);
  const sectors: SectorRotation[] = SECTORS.map((sector) => {
    const mine = tokens.filter((x) => x.sector === sector);
    const mcapNow = t.now.get(sector) ?? 0;
    const mcap7d = t.then.get(sector) ?? 0;
    const shareNow = pct(mcapNow, t.totalNow);
    const shareThen = pct(mcap7d, t.totalThen);

    let largest: SectorRotation["largest"] = null;
    let deltaExLargest: number | null = null;
    if (mine.length) {
      const top = mine.reduce((a, b) => (b.mcapNow > a.mcapNow ? b : a));
      largest = { id: top.id, symbol: top.symbol, shareOfSectorPct: pct(top.mcapNow, mcapNow) };
      if (mine.length > 1) deltaExLargest = deltaFor(sector, tokens.filter((x) => x.id !== top.id));
    }

    const returns = mine.filter((x) => x.price7d > 0).map((x) => (x.priceNow / x.price7d - 1) * 100);

    // Build 7-day sector share sparkline & 48h momentum when daily series are present
    const hasSeries = tokens.some((x) => x.mcapSeries7d && x.mcapSeries7d.length === 7);
    let trend7dPct: number[] | undefined;
    let momentum48hPp: number | null = null;
    let momentumLabel: "Accelerating" | "Steady" | "Cooling" | undefined;

    if (hasSeries) {
      trend7dPct = Array.from({ length: 7 }, (_, dayIdx) => {
        let secSum = 0;
        let allSum = 0;
        for (const tok of tokens) {
          const val = tok.mcapSeries7d?.[dayIdx] ?? tok.mcapNow;
          allSum += val;
          if (tok.sector === sector) secSum += val;
        }
        return pct(secSum, allSum);
      });
      const m48 = trend7dPct[6] - trend7dPct[4];
      momentum48hPp = m48;
      const d7 = shareNow - shareThen;
      if (d7 >= 0 && m48 >= 0.05) momentumLabel = "Accelerating";
      else if (d7 < 0 && m48 <= -0.05) momentumLabel = "Cooling";
      else if (d7 >= 0 && m48 <= -0.05) momentumLabel = "Cooling";
      else if (d7 < 0 && m48 >= 0.05) momentumLabel = "Accelerating";
      else momentumLabel = "Steady";
    }

    return {
      sector,
      tokenCount: mine.length,
      thin: mine.length < minTokens,
      mcapNowUsd: mcapNow,
      mcap7dUsd: mcap7d,
      shareNowPct: shareNow,
      shareThenPct: shareThen,
      deltaPp: shareNow - shareThen,
      largest,
      deltaExLargestPp: deltaExLargest,
      indexEqualWeightPct: returns.length ? returns.reduce((a, b) => a + b, 0) / returns.length : 0,
      indexMedianPct: median(returns),
      breadthUpPct: returns.length ? (returns.filter((r) => r > 0).length / returns.length) * 100 : 0,
      trend7dPct,
      momentum48hPp,
      momentumLabel,
    };
  });

  const ranked = [...sectors].sort((a, b) => b.deltaPp - a.deltaPp);
  const leader = ranked.find((s) => !s.thin)?.sector ?? null;
  return {
    tokenCount: tokens.length,
    trackedMcapNowUsd: t.totalNow,
    trackedMcap7dUsd: t.totalThen,
    leader,
    sectors: ranked,
  };
}

/** Picks the point in a daily series closest to the target time. */
export function nearestPoint(series: [number, number][], targetMs: number): [number, number] | null {
  if (!series.length) return null;
  return series.reduce((best, p) => (Math.abs(p[0] - targetMs) < Math.abs(best[0] - targetMs) ? p : best));
}
