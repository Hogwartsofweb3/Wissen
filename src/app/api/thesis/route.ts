import { NextRequest, NextResponse } from "next/server";
import { buildInvestmentThesis } from "@/lib/thesis/build";
import { resolveWeeklyFeaturedPick } from "@/lib/thesis/schedule";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const requestedId = req.nextUrl.searchParams.get("id")?.trim();
    const weeklySchedule = await resolveWeeklyFeaturedPick();
    const targetId = requestedId || weeklySchedule.coinId;
    const report = await buildInvestmentThesis(targetId);
    return NextResponse.json({ ...report, weeklySchedule });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not build investment thesis" },
      { status: 400 },
    );
  }
}
