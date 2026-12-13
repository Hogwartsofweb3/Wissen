import { marketChart } from "../coingecko/endpoints";
import { SourceLog, type SourceSummary } from "../coingecko/sources";
import { mapPool } from "../util";
import { buildUniverse, type UniverseResult } from "../universe/build";
import { computeRotation, nearestPoint, type RotationReport, type RotationToken } from "./compute";

export type RotationResult = {
  generatedAt: string;
  /** Timestamp of the baseline points actually used (nearest daily point to 7 days ago). */
  baselineFrom: string;
  baselineTo: string;
  universe: Omit<UniverseResult, "tokens" | "sources">;
  /** Universe tokens dropped because history was missing or zero. */
  droppedNoHistory: string[];
  report: RotationReport;
  tokens: RotationToken[];
  sources: SourceSummary[];
};

export async function buildRotation(opts: { maxPages?: number; concurrency?: number; log?: (m: string) => void } = {}): Promise<RotationResult> {
  const say = opts.log ?? (() => undefined);
  const universe = await buildUniverse({ maxPages: opts.maxPages, log: say });
  const sources = new SourceLog();

  const target = Date.now() - 7 * 86_400_000;
  say(`Fetching 8-day history for ${universe.tokens.length} tokens...`);
  const dropped: string[] = [];
  const baseline: number[] = [];
  const tokens: RotationToken[] = [];

  await mapPool(universe.tokens, opts.concurrency ?? 6, async (u) => {
    const r = await marketChart(u.id, 8);
    sources.add(r.source);
    const mc = r.data.market_caps;
    const pr = r.data.prices;
    const nowPt = mc.length ? mc[mc.length - 1] : null;
    const thenPt = nearestPoint(mc, target);
    const nowPrice = pr.length ? pr[pr.length - 1] : null;
    const thenPrice = nearestPoint(pr, target);
    if (!nowPt || !thenPt || !nowPrice || !thenPrice || nowPt[1] <= 0 || thenPt[1] <= 0 || thenPrice[1] <= 0) {
      dropped.push(u.id);
      return;
    }
    const nowMs = Date.now();
    const mcapSeries7d = Array.from({ length: 7 }, (_, i) => {
      const daysAgo = 6 - i;
      const pt = nearestPoint(mc, nowMs - daysAgo * 86_400_000);
      return pt && pt[1] > 0 ? pt[1] : nowPt[1];
    });
    baseline.push(thenPt[0]);
    tokens.push({
      id: u.id,
      symbol: u.symbol,
      sector: u.sector,
      mcapNow: nowPt[1],
      mcap7d: thenPt[1],
      priceNow: nowPrice[1],
      price7d: thenPrice[1],
      mcapSeries7d,
    });
  });

  const report = computeRotation(tokens);
  const { tokens: _t, sources: _s, ...universeMeta } = universe;
  void _t;
  void _s;
  return {
    generatedAt: new Date().toISOString(),
    baselineFrom: new Date(baseline.length ? Math.min(...baseline) : target).toISOString(),
    baselineTo: new Date(baseline.length ? Math.max(...baseline) : target).toISOString(),
    universe: universeMeta,
    droppedNoHistory: dropped,
    report,
    tokens,
    sources: [...universe.sources, ...sources.summary().filter((s) => s.endpoint === "/coins/{id}/market_chart")],
  };
}
