import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { insights, news } from "@/lib/coingecko/endpoints";
import { hashForecastPayload } from "@/lib/forecasts/hash";
import { SolanaClusterSchema } from "@/lib/forecasts/schema";
import { getForecast } from "@/lib/forecasts/store";
import { verifyMemoOnChain } from "@/lib/solana/memo";

export const dynamic = "force-dynamic";

const VerifyBodySchema = z.object({
  forecastId: z.string().min(1).optional(),
  payload: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
  hash: z.string().optional(),
  signature: z.string().optional(),
  cluster: SolanaClusterSchema.optional(),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const body = VerifyBodySchema.parse(raw);

    let canonical: string | null = null;
    let computedHash: string | null = null;
    let storedHash: string | null = null;
    let signature = body.signature?.trim() || "";
    let cluster = body.cluster;
    let lookupCoinId = "solana";
    let forecastSummary = "";
    let forecastId: string | null = body.forecastId ?? null;

    if (body.forecastId) {
      const rec = await getForecast(body.forecastId);
      if (!rec) {
        return NextResponse.json({ error: `Forecast "${body.forecastId}" not found.` }, { status: 404 });
      }
      const hashed = hashForecastPayload(rec.payload);
      canonical = hashed.canonical;
      computedHash = hashed.hash;
      storedHash = rec.hash;
      if (!signature && rec.stamp) signature = rec.stamp.signature;
      if (!cluster && rec.stamp) cluster = rec.stamp.cluster;

      if (rec.payload.kind === "token") {
        lookupCoinId = rec.payload.tokenId;
        forecastSummary = `${rec.payload.tokenName} (${rec.payload.symbol.toUpperCase()}): Entry $${rec.payload.entryPriceUsd}, Target $${rec.payload.targetPriceUsd}, Wrong below $${rec.payload.invalidationPriceUsd}.`;
      } else {
        lookupCoinId = "solana";
        forecastSummary = `${rec.payload.sector} sector rotation call: baseline ${rec.payload.baselineSharePct.toFixed(1)}% share, goal +${rec.payload.targetDeltaPp.toFixed(2)}pp over ${rec.payload.horizonDays} days.`;
      }
    } else if (body.payload !== undefined) {
      const obj = typeof body.payload === "string" ? JSON.parse(body.payload) : body.payload;
      const hashed = hashForecastPayload(obj);
      canonical = hashed.canonical;
      computedHash = hashed.hash;
    }

    const expectedHash = (computedHash || body.hash || "").trim().toLowerCase() || undefined;
    const localIntegrityMatch =
      storedHash && computedHash
        ? storedHash === computedHash
        : body.hash && computedHash
          ? body.hash.trim().toLowerCase() === computedHash
          : null;

    // Cross-check live CoinGecko /news & /insights around the token or Solana ecosystem
    let liveNews: { title: string; url: string; sourceName: string; postedAt: string }[] = [];
    let liveInsights: { title: string; description: string; postedAt: string }[] = [];
    if (process.env.COINGECKO_API_KEY?.trim()) {
      try {
        const n = await news(lookupCoinId);
        const list = n.data.length ? n.data : (await news("solana")).data;
        liveNews = list.slice(0, 3).map((item) => ({
          title: item.title,
          url: item.url,
          sourceName: item.source_name,
          postedAt: item.posted_at,
        }));
      } catch {
        // non-fatal
      }
      try {
        const ins = await insights(lookupCoinId);
        const list = ins.data.length ? ins.data : (await insights("solana")).data;
        liveInsights = list.slice(0, 2).map((item) => ({
          title: item.title,
          description: item.description,
          postedAt: item.posted_at,
        }));
      } catch {
        // non-fatal
      }
    }

    if (!signature) {
      return NextResponse.json({
        forecastId,
        forecastSummary,
        canonical,
        computedHash,
        storedHash,
        localIntegrityMatch,
        onChain: null,
        liveNews,
        liveInsights,
        overallVerified: false,
        note: "Hash computed locally. Add a Solana transaction signature to check it on-chain.",
      });
    }

    const onChain = await verifyMemoOnChain({
      signature,
      expectedHash,
      cluster,
    });

    const overallVerified =
      onChain.verified && (localIntegrityMatch === null ? true : localIntegrityMatch);

    return NextResponse.json({
      forecastId,
      forecastSummary,
      canonical,
      computedHash,
      storedHash,
      localIntegrityMatch,
      onChain,
      liveNews,
      liveInsights,
      overallVerified,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification request failed" },
      { status: 400 },
    );
  }
}
