import { NextRequest, NextResponse } from "next/server";
import { buildGainersLosers, type GainersLosersResult } from "@/lib/gainers/build";
import { readShortReport, writeShortReport } from "@/lib/reports/cache";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
    if (!forceRefresh) {
      const cached = await readShortReport<GainersLosersResult>("gainers-latest", 6 * 3600);
      if (cached) return NextResponse.json({ ...cached, fromShortCache: true });
    }

    const isVercel = process.env.VERCEL === "1";
    const fresh = await buildGainersLosers({ maxPages: isVercel ? 1 : undefined });
    await writeShortReport("gainers-latest", fresh);
    return NextResponse.json({ ...fresh, fromShortCache: false });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute gainers and losers" },
      { status: 500 },
    );
  }
}
