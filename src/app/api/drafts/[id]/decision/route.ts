import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { decideDraft } from "@/lib/writing/drafts";

const DecisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().max(300).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = DecisionSchema.parse(await req.json());
    const updated = await decideDraft(id, body.decision, body.note);
    return NextResponse.json({ draft: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record decision" },
      { status: 400 },
    );
  }
}
