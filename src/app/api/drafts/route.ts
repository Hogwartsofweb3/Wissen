import { NextResponse } from "next/server";
import { listDrafts } from "@/lib/writing/drafts";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const drafts = await listDrafts();
    return NextResponse.json({
      drafts,
      claudeConfigured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load drafts" },
      { status: 500 },
    );
  }
}
