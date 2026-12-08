import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getForecast } from "@/lib/forecasts/store";
import { actionHeaders, buildFollowMemoTransaction } from "@/lib/solana/actions";
import { resolveCluster } from "@/lib/solana/config";

export const dynamic = "force-dynamic";

const PostBodySchema = z.object({
  account: z.string().min(32).max(64),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: actionHeaders() });
}

/**
 * Solana Action (Blink) GET endpoint for any Wissen forecast (SPEC Section 10).
 * Shows the forecast card, its status, SHA-256 stamp prefix, and a research-only
 * "Follow Call (Memo)" action + link to verify on-chain. Never executes trades or payments.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const rec = await getForecast(id);
  const cluster = rec?.stamp?.cluster ?? resolveCluster();
  const headers = actionHeaders(cluster);

  if (!rec) {
    return NextResponse.json({ message: `Forecast "${id}" not found.` }, { status: 404, headers });
  }

  const origin = req.nextUrl.origin;
  const p = rec.payload;
  const status = rec.score?.status ?? "Open";
  const title =
    p.kind === "token"
      ? `Wissen Call: ${p.symbol.toUpperCase()} (${p.sector}) · ${status}`
      : `Wissen Sector Call: ${p.sector} · ${status}`;

  const summary =
    p.kind === "token"
      ? `Entry $${p.entryPriceUsd} · Target $${p.targetPriceUsd} · Invalidation $${p.invalidationPriceUsd} (${p.horizonDays}d).`
      : `Baseline ${p.baselineSharePct.toFixed(2)}% share · Target ${p.targetDeltaPp >= 0 ? "+" : ""}${p.targetDeltaPp.toFixed(2)}pp (${p.horizonDays}d).`;

  const description = [
    summary,
    `SHA-256: ${rec.hash.slice(0, 16)}...`,
    rec.stamp ? `Stamped on Solana (${rec.stamp.cluster}).` : "Pending Solana Memo stamp.",
    `Verify full hash & Memo proof at ${origin}/verify?id=${encodeURIComponent(rec.id)}`,
    "Research only, not financial advice. Data by CoinGecko API.",
  ].join(" ");

  return NextResponse.json(
    {
      type: "action",
      icon: `${origin}/api/card?type=call&id=${encodeURIComponent(rec.id)}`,
      title,
      description,
      label: "Follow Call (On-Chain Memo)",
      links: {
        actions: [
          {
            type: "transaction",
            label: "Follow Call (Research Memo · 0 SOL)",
            href: `${origin}/api/actions/call/${encodeURIComponent(rec.id)}`,
          },
          {
            type: "external-link",
            label: "Verify Hash & Stamp",
            href: `${origin}/verify?id=${encodeURIComponent(rec.id)}`,
          },
        ],
      },
    },
    { headers },
  );
}

/**
 * Solana Action POST endpoint: returns an unsigned SPL Memo transaction so the
 * reader's wallet can bookmark this forecast on Solana (zero transfer / zero trade).
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const rec = await getForecast(id);
  const cluster = rec?.stamp?.cluster ?? resolveCluster();
  const headers = actionHeaders(cluster);

  if (!rec) {
    return NextResponse.json({ message: `Forecast "${id}" not found.` }, { status: 404, headers });
  }

  try {
    const body = PostBodySchema.parse(await req.json());
    const built = await buildFollowMemoTransaction({
      account: body.account,
      forecastId: rec.id,
      hash: rec.hash,
      cluster,
    });

    return NextResponse.json(
      {
        type: "transaction",
        transaction: built.transactionBase64,
        message: `Research bookmark memo (${built.memoText}) ready to sign on Solana ${built.cluster}. Zero SOL transferred.`,
      },
      { headers },
    );
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to construct research memo transaction" },
      { status: 400, headers },
    );
  }
}
