import { NextRequest, NextResponse } from "next/server";
import { buildProtocolComparison, type ProtocolComparisonResult } from "@/lib/modules/comparison";
import { readShortReport, writeShortReport } from "@/lib/reports/cache";
import { buildRotation, type RotationResult } from "@/lib/rotation/build";
import { buildUniverse } from "@/lib/universe/build";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    let rotation = refresh ? null : await readShortReport<RotationResult>("rotation-latest", 6 * 3600);
    let comparison = refresh ? null : await readShortReport<ProtocolComparisonResult>("comparison-latest", 6 * 3600);

    if (!rotation) {
      rotation = await buildRotation();
      await writeShortReport("rotation-latest", rotation);
    }
    if (!comparison) {
      const uni = await buildUniverse({ maxPages: process.env.VERCEL === "1" ? 4 : undefined });
      comparison = await buildProtocolComparison({ rotation, universeTokens: uni.tokens, limit: 3 });
      await writeShortReport("comparison-latest", comparison);
    }

    return NextResponse.json({ rotation, comparison });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load weekly rotation data" },
      { status: 500 },
    );
  }
}
