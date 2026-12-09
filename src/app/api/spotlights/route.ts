import { NextRequest, NextResponse } from "next/server";
import { buildDailySpotlights, type SpotlightsResult } from "@/lib/modules/spotlights";
import { readShortReport, writeShortReport } from "@/lib/reports/cache";
import { buildRotation, type RotationResult } from "@/lib/rotation/build";
import { buildUniverse } from "@/lib/universe/build";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    let spotlights = refresh ? null : await readShortReport<SpotlightsResult>("spotlights-latest", 6 * 3600);

    if (!spotlights) {
      let rotation = await readShortReport<RotationResult>("rotation-latest", 6 * 3600);
      if (!rotation) {
        rotation = await buildRotation();
        await writeShortReport("rotation-latest", rotation);
      }
      const uni = await buildUniverse({ maxPages: process.env.VERCEL === "1" ? 4 : undefined });
      spotlights = await buildDailySpotlights({ rotation, universeTokens: uni.tokens });
      await writeShortReport("spotlights-latest", spotlights);
    }

    return NextResponse.json(spotlights);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load daily spotlights" },
      { status: 500 },
    );
  }
}
