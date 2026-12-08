import { NextResponse } from "next/server";
import { listForecasts, summarizeScorecard } from "@/lib/forecasts/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const forecasts = await listForecasts();
    const summary = summarizeScorecard(forecasts);
    return NextResponse.json({
      summary,
      forecasts,
      attribution: "Data by CoinGecko API",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load forecasts" },
      { status: 500 },
    );
  }
}
