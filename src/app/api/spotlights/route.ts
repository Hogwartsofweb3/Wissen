import { NextRequest, NextResponse } from "next/server";
import { buildDailySpotlights, type SpotlightsResult } from "@/lib/modules/spotlights";
import { readShortReport, writeShortReport } from "@/lib/reports/cache";
import { buildRotation, type RotationResult } from "@/lib/rotation/build";
import { buildUniverse, type UniverseResult } from "@/lib/universe/build";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    const isVercel = process.env.VERCEL === "1";
    const maxPages = isVercel ? 1 : undefined;

    let spotlights = refresh ? null : await readShortReport<SpotlightsResult>("spotlights-latest", 6 * 3600);

    if (!spotlights) {
      let rotation = await readShortReport<RotationResult>("rotation-latest", 6 * 3600);
      if (!rotation) {
        rotation = await buildRotation({ maxPages, concurrency: isVercel ? 10 : 6 });
        await writeShortReport("rotation-latest", rotation);
      }
      let uni = await readShortReport<UniverseResult>("universe-latest", 6 * 3600);
      if (!uni) {
        uni = await buildUniverse({ maxPages });
        await writeShortReport("universe-latest", uni);
      }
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
