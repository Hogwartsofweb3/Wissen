import { NextResponse } from "next/server";
import { marketsByIds } from "@/lib/coingecko/endpoints";
import { evaluateTokenForecast } from "@/lib/forecasts/scorer";
import type { ForecastScore, TokenForecastPayload } from "@/lib/forecasts/schema";
import { listForecasts } from "@/lib/forecasts/store";

export const dynamic = "force-dynamic";

/**
 * Computes fresh live "Reality" scores for all open token forecasts directly
 * from CoinGecko (ttlSeconds: 0) without needing filesystem writes on Vercel.
 */
export async function GET() {
  try {
    const all = await listForecasts();
    const openTokens = all.filter(
      (r) => r.payload.kind === "token" && (!r.score || r.score.status === "Open"),
    );

    const liveScores: Record<string, ForecastScore> = {};
    if (openTokens.length) {
      const ids = [...new Set(openTokens.map((r) => (r.payload as TokenForecastPayload).tokenId))];
      const fresh = await marketsByIds(ids, 0);
      const byId = new Map(fresh.data.map((m) => [m.id, m]));
      const now = new Date();

      for (const rec of openTokens) {
        const p = rec.payload as TokenForecastPayload;
        const row = byId.get(p.tokenId);
        if (!row || !(row.current_price > 0)) continue;
        liveScores[rec.id] = evaluateTokenForecast(p, {
          currentPriceUsd: row.current_price,
          now,
          sources: [{ endpoint: fresh.source.endpoint, fetchedAt: fresh.source.fetchedAt }],
        });
      }
    }

    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      liveScores,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not fetch live scores" },
      { status: 500 },
    );
  }
}
