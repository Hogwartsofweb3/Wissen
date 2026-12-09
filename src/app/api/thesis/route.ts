import { NextRequest, NextResponse } from "next/server";
import { buildInvestmentThesis } from "@/lib/thesis/build";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id") || "collector-crypt";
    const report = await buildInvestmentThesis(id);
    return NextResponse.json(report);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not build investment thesis" },
      { status: 400 },
    );
  }
}
