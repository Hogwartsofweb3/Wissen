import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashForecastPayload } from "@/lib/forecasts/hash";
import { SolanaClusterSchema } from "@/lib/forecasts/schema";
import { getForecast } from "@/lib/forecasts/store";
import { verifyMemoOnChain } from "@/lib/solana/memo";

export const dynamic = "force-dynamic";

const VerifyBodySchema = z.object({
  forecastId: z.string().min(1).optional(),
  /** Raw JSON string or object of a forecast payload to canonicalize and hash. */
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
    } else if (body.payload !== undefined) {
      const obj = typeof body.payload === "string" ? JSON.parse(body.payload) : body.payload;
      const hashed = hashForecastPayload(obj);
      canonical = hashed.canonical;
      computedHash = hashed.hash;
    }

    const expectedHash = (computedHash || body.hash || "").trim().toLowerCase() || undefined;
    const localIntegrityMatch =
      storedHash && computedHash ? storedHash === computedHash : body.hash && computedHash ? body.hash.trim().toLowerCase() === computedHash : null;

    if (!signature) {
      return NextResponse.json({
        canonical,
        computedHash,
        storedHash,
        localIntegrityMatch,
        onChain: null,
        overallVerified: false,
        note: "Hash computed locally. Provide a Solana transaction signature to verify on-chain.",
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
      canonical,
      computedHash,
      storedHash,
      localIntegrityMatch,
      onChain,
      overallVerified,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Verification request failed" },
      { status: 400 },
    );
  }
}
