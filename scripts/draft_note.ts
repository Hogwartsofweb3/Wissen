import { promises as fs } from "node:fs";
import path from "node:path";
import type { RotationResult } from "../src/lib/rotation/build";
import { draftProseWithGate } from "../src/lib/writing/claude";
import { saveDraft } from "../src/lib/writing/drafts";

/**
 * Drafts the weekly rotation note from the latest computed RotationResult
 * through Claude (or deterministic fallback if ANTHROPIC_API_KEY is unset),
 * runs the mandatory Number-Check gate, and queues it in outputs/drafts.json
 * for human approval on /approval.
 *
 *   npm run draft:weekly
 */
async function main() {
  const rotPath = path.resolve(process.cwd(), ".cache/reports/rotation-latest.json");
  const rot = JSON.parse(await fs.readFile(rotPath, "utf8")) as RotationResult;

  // Pass ONLY computed summary JSON (never raw CoinGecko responses)
  const inputJson = {
    generatedAt: rot.generatedAt,
    baselineFrom: rot.baselineFrom,
    baselineTo: rot.baselineTo,
    thresholds: rot.universe.thresholds,
    report: rot.report,
  };

  const dateTag = rot.generatedAt.slice(0, 10);
  const title = `Solana Weekly Narrative Rotation (${dateTag}): ${rot.report.leader ?? "Overview"} Leads`;
  const generated = await draftProseWithGate({
    kind: "weekly_note",
    title,
    inputJson,
    instructions:
      "Highlight the leading sector, the concentration check (ex-largest token), the scale check (equal-weight return and breadth), and the lagging sector.",
  });

  const saved = await saveDraft({
    id: `draft-${dateTag}-weekly-note`,
    kind: "weekly_note",
    title: generated.title,
    body: generated.body,
    provider: generated.provider,
    model: generated.model,
    inputJson,
    sources: rot.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt })),
  });

  console.log(`Saved draft ${saved.id} (${saved.provider} / ${saved.model}, attempts=${generated.attempts})`);
  console.log(
    `Number-Check: ${saved.numberCheck.passed ? "PASSED" : "REJECTED"} (${saved.numberCheck.verified.length} verified, ${saved.numberCheck.rejected.length} rejected)`,
  );
  console.log(`Approval status: ${saved.status}`);
  if (saved.numberCheck.rejected.length) {
    console.log("Rejected tokens:", saved.numberCheck.rejected.map((r) => r.raw).join(", "));
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
