import { NextResponse } from "next/server";
import { actionHeaders } from "@/lib/solana/actions";

export const dynamic = "force-dynamic";

const MANIFEST = {
  rules: [
    { pathPattern: "/scorecard/*", apiPath: "/api/actions/call/*" },
    { pathPattern: "/api/actions/call/*", apiPath: "/api/actions/call/*" },
  ],
};

export async function GET() {
  return NextResponse.json(MANIFEST, { headers: actionHeaders() });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: actionHeaders() });
}
