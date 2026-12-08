import { marketChart, marketsByIds } from "../coingecko/endpoints";
import type { RotationReport } from "../rotation/compute";
import { buildRotation } from "../rotation/build";
import type {
  ForecastRecord,
  ForecastScore,
  SectorForecastPayload,
  SourceRef,
  TokenForecastPayload,
} from "./schema";
import { listForecasts, recordScore } from "./store";

/**
 * Pure deterministic scoring logic (SPEC Rule 1 & Section 6).
 * Code computes every number; scoring always uses fresh CoinGecko data.
 */

export type PricePoint = { timestampMs: number; priceUsd: number };

/**
 * Evaluates a token forecast against fresh price data and optional price history
 * since `createdAt`.
 *
 * Chronological order rule:
 * - Walks price observations after `createdAt` in ascending time order up to `expiresAt`.
 * - Whichever barrier (target or invalidation) is breached first decides Hit vs Miss.
 * - If neither barrier was breached and `now >= expiresAt`, the forecast expires as Miss.
 * - Otherwise, status remains Open with live return %.
 */
export function evaluateTokenForecast(
  payload: TokenForecastPayload,
  opts: {
    currentPriceUsd: number;
    history?: PricePoint[];
    now?: Date;
    sources: SourceRef[];
  },
): ForecastScore {
  const now = opts.now ?? new Date();
  const createdMs = Date.parse(payload.createdAt);
  const expiresMs = Date.parse(payload.expiresAt);
  const current = opts.currentPriceUsd;
  const returnPct = ((current - payload.entryPriceUsd) / payload.entryPriceUsd) * 100;

  const isTargetHit = (p: number) =>
    payload.direction === "upside" ? p >= payload.targetPriceUsd : p <= payload.targetPriceUsd;
  const isInvalidated = (p: number) =>
    payload.direction === "upside" ? p <= payload.invalidationPriceUsd : p >= payload.invalidationPriceUsd;

  // Build ordered observations inside the forecast window (createdAt .. min(now, expiresAt))
  const windowEnd = Math.min(now.getTime(), expiresMs);
  const points: PricePoint[] = (opts.history ?? [])
    .filter((pt) => pt.timestampMs >= createdMs && pt.timestampMs <= windowEnd && pt.priceUsd > 0)
    .sort((a, b) => a.timestampMs - b.timestampMs);

  // Include current live price if we are still within or right at the window
  if (now.getTime() <= expiresMs) {
    points.push({ timestampMs: now.getTime(), priceUsd: current });
  }

  let observedHighUsd: number | undefined;
  let observedLowUsd: number | undefined;
  for (const pt of points) {
    if (observedHighUsd === undefined || pt.priceUsd > observedHighUsd) observedHighUsd = pt.priceUsd;
    if (observedLowUsd === undefined || pt.priceUsd < observedLowUsd) observedLowUsd = pt.priceUsd;
  }

  for (const pt of points) {
    // Check invalidation before target if both ever occurred on the exact same coarse point (conservative grading)
    if (isInvalidated(pt.priceUsd)) {
      return {
        status: "Miss",
        scoredAt: now.toISOString(),
        currentPriceUsd: current,
        returnPct,
        observedHighUsd,
        observedLowUsd,
        reason: `Invalidation level ($${payload.invalidationPriceUsd}) breached at $${pt.priceUsd.toPrecision(4)} on ${new Date(pt.timestampMs).toISOString().slice(0, 10)}.`,
        sources: opts.sources,
      };
    }
    if (isTargetHit(pt.priceUsd)) {
      return {
        status: "Hit",
        scoredAt: now.toISOString(),
        currentPriceUsd: current,
        returnPct,
        observedHighUsd,
        observedLowUsd,
        reason: `Target level ($${payload.targetPriceUsd}) reached at $${pt.priceUsd.toPrecision(4)} on ${new Date(pt.timestampMs).toISOString().slice(0, 10)}.`,
        sources: opts.sources,
      };
    }
  }

  if (now.getTime() >= expiresMs) {
    return {
      status: "Miss",
      scoredAt: now.toISOString(),
      currentPriceUsd: current,
      returnPct,
      observedHighUsd,
      observedLowUsd,
      reason: `Horizon expired on ${payload.expiresAt.slice(0, 10)} without reaching target ($${payload.targetPriceUsd}). Latest price $${current.toPrecision(4)}.`,
      sources: opts.sources,
    };
  }

  return {
    status: "Open",
    scoredAt: now.toISOString(),
    currentPriceUsd: current,
    returnPct,
    observedHighUsd,
    observedLowUsd,
    reason: `Open (${returnPct >= 0 ? "+" : ""}${returnPct.toFixed(2)}% vs entry $${payload.entryPriceUsd}; target $${payload.targetPriceUsd}, invalidation $${payload.invalidationPriceUsd}).`,
    sources: opts.sources,
  };
}

/**
 * Evaluates a sector Rotation Delta forecast against a fresh RotationReport.
 * Remains Open until `expiresAt`, then grades Hit or Miss against `targetDeltaPp`.
 */
export function evaluateSectorForecast(
  payload: SectorForecastPayload,
  opts: {
    report: RotationReport;
    now?: Date;
    sources: SourceRef[];
  },
): ForecastScore {
  const now = opts.now ?? new Date();
  const expiresMs = Date.parse(payload.expiresAt);
  const sectorRow = opts.report.sectors.find((s) => s.sector === payload.sector);
  if (!sectorRow) {
    throw new Error(`Sector "${payload.sector}" not found in rotation report.`);
  }

  const actualDeltaPp = sectorRow.deltaPp;
  const actualSharePct = sectorRow.shareNowPct;
  const meetsTarget =
    payload.expectedDirection === "gain"
      ? actualDeltaPp >= payload.targetDeltaPp
      : actualDeltaPp <= payload.targetDeltaPp;

  if (now.getTime() < expiresMs) {
    return {
      status: "Open",
      scoredAt: now.toISOString(),
      actualDeltaPp,
      actualSharePct,
      reason: `Open until ${payload.expiresAt.slice(0, 10)}. Current 7d Rotation Delta is ${actualDeltaPp >= 0 ? "+" : ""}${actualDeltaPp.toFixed(2)}pp (target ${payload.targetDeltaPp >= 0 ? "+" : ""}${payload.targetDeltaPp.toFixed(2)}pp).`,
      sources: opts.sources,
    };
  }

  return {
    status: meetsTarget ? "Hit" : "Miss",
    scoredAt: now.toISOString(),
    actualDeltaPp,
    actualSharePct,
    reason: meetsTarget
      ? `Sector ${payload.sector} achieved ${actualDeltaPp >= 0 ? "+" : ""}${actualDeltaPp.toFixed(2)}pp Rotation Delta (target ${payload.targetDeltaPp >= 0 ? "+" : ""}${payload.targetDeltaPp.toFixed(2)}pp).`
      : `Sector ${payload.sector} finished at ${actualDeltaPp >= 0 ? "+" : ""}${actualDeltaPp.toFixed(2)}pp Rotation Delta, missing target ${payload.targetDeltaPp >= 0 ? "+" : ""}${payload.targetDeltaPp.toFixed(2)}pp.`,
    sources: opts.sources,
  };
}

/**
 * Fetches fresh CoinGecko data (bypassing cache) and scores every open forecast
 * in the immutable store. Already-finalized (Hit/Miss) forecasts are skipped.
 */
export async function scoreAllOpenForecasts(opts: {
  includeSectorForecasts?: boolean;
  rotationReport?: { report: RotationReport; sources: SourceRef[] };
  log?: (msg: string) => void;
} = {}): Promise<{ updated: ForecastRecord[]; skippedFinalized: number }> {
  const say = opts.log ?? (() => undefined);
  const all = await listForecasts();
  const openRecords = all.filter((r) => !r.score || r.score.status === "Open");
  const skippedFinalized = all.length - openRecords.length;

  const openTokens = openRecords.filter((r) => r.payload.kind === "token");
  const openSectors = openRecords.filter((r) => r.payload.kind === "sector");

  const updated: ForecastRecord[] = [];
  const now = new Date();

  if (openTokens.length) {
    const tokenIds = [...new Set(openTokens.map((r) => (r.payload as TokenForecastPayload).tokenId))];
    say(`Fetching fresh prices for ${tokenIds.length} forecast token(s)...`);
    const freshMarkets = await marketsByIds(tokenIds, 0);
    const byId = new Map(freshMarkets.data.map((m) => [m.id, m]));

    for (const rec of openTokens) {
      const p = rec.payload as TokenForecastPayload;
      const row = byId.get(p.tokenId);
      if (!row || !(row.current_price > 0)) {
        say(`  Skipping ${rec.id}: no fresh price returned for ${p.tokenId}`);
        continue;
      }

      const sources: SourceRef[] = [
        { endpoint: freshMarkets.source.endpoint, fetchedAt: freshMarkets.source.fetchedAt },
      ];

      // Fetch daily history if forecast is older than 1 day so we catch intra-window target/invalidation touches
      const ageDays = Math.ceil((now.getTime() - Date.parse(p.createdAt)) / 86_400_000);
      let history: PricePoint[] = [];
      if (ageDays >= 1) {
        const chart = await marketChart(p.tokenId, Math.min(Math.max(ageDays + 1, 2), 90));
        sources.push({ endpoint: chart.source.endpoint, fetchedAt: chart.source.fetchedAt });
        history = chart.data.prices.map(([ts, price]) => ({ timestampMs: ts, priceUsd: price }));
      }

      const score = evaluateTokenForecast(p, {
        currentPriceUsd: row.current_price,
        history,
        now,
        sources,
      });
      const saved = await recordScore(rec.id, score);
      updated.push(saved);
      say(`  Scored ${rec.id} (${p.symbol.toUpperCase()}): ${score.status} — ${score.reason}`);
    }
  }

  if (openSectors.length && (opts.includeSectorForecasts ?? true)) {
    let report = opts.rotationReport?.report;
    let sources = opts.rotationReport?.sources;
    if (!report || !sources) {
      say("Building fresh rotation report to score sector forecast(s)...");
      const built = await buildRotation({ log: say });
      report = built.report;
      sources = built.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }));
    }

    for (const rec of openSectors) {
      const p = rec.payload as SectorForecastPayload;
      const score = evaluateSectorForecast(p, { report, now, sources });
      const saved = await recordScore(rec.id, score);
      updated.push(saved);
      say(`  Scored ${rec.id} (${p.sector}): ${score.status} — ${score.reason}`);
    }
  }

  return { updated, skippedFinalized };
}
