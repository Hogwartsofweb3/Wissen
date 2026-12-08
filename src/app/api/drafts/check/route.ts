import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyDraftNumbers } from "@/lib/writing/numberCheck";

const CheckBodySchema = z.object({
  body: z.string(),
  inputJson: z.unknown(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = CheckBodySchema.parse(await req.json());
    const result = verifyDraftNumbers(parsed.body, parsed.inputJson);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Number-check failed" },
      { status: 400 },
    );
  }
}
