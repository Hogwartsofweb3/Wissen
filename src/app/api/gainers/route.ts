import { promises as fs } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { buildGainersLosers, type GainersLosersResult } from "@/lib/gainers/build";
import { CACHE } from "@/lib/config";

export const dynamic = "force-dynamic";

const reportFile = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), ".cache", "reports", "gainers-latest.json");

async function readFreshCachedReport(): Promise<GainersLosersResult | null> {
  try {
    const raw = await fs.readFile(reportFile(), "utf8");
    const parsed = JSON.parse(raw) as GainersLosersResult;
    const ageMs = Date.now() - Date.parse(parsed.generatedAt);
    // Respect SPEC Section 6: cached report is strictly under 24h (use 6h TTL for quick UI loads)
    if (ageMs >= 0 && ageMs < Math.min(6 * 3600, CACHE.maxTtlSeconds) * 1000) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
    if (!forceRefresh) {
      const cached = await readFreshCachedReport();
      if (cached) return NextResponse.json({ ...cached, fromShortCache: true });
    }

    const fresh = await buildGainersLosers();
    await fs.mkdir(path.dirname(reportFile()), { recursive: true });
    await fs.writeFile(reportFile(), JSON.stringify(fresh, null, 2), "utf8");
    return NextResponse.json({ ...fresh, fromShortCache: false });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to compute gainers & losers" },
      { status: 500 },
    );
  }
}
