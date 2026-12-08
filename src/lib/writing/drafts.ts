import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { SourceRefSchema } from "../forecasts/schema";
import { verifyDraftNumbers, type NumberCheckResult } from "./numberCheck";

/**
 * Draft & Human Approval store (SPEC Rules 2, 4 & Section 6).
 *
 * - Stores ONLY Wissen's own draft and approved text + check metadata in `outputs/drafts.json`.
 * - A draft with `numberCheck.passed === false` CANNOT be approved or published.
 * - Nothing is ever published automatically: a human must approve via `/approval`.
 */

export const ApprovalStatusSchema = z.enum([
  "rejected_by_check",
  "pending_review",
  "approved",
  "rejected_by_human",
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const DraftKindSchema = z.enum([
  "weekly_note",
  "weekly_thesis",
  "spotlight",
  "news_story",
  "protocol_comparison",
]);

export const DraftRecordSchema = z.object({
  id: z.string().min(3),
  kind: DraftKindSchema,
  title: z.string().min(3),
  body: z.string().min(10),
  provider: z.enum(["claude", "deterministic-fallback", "manual"]),
  model: z.string(),
  createdAt: z.string().datetime(),
  /** Structured computed JSON fed to the AI (Wissen's own computed summary, never raw API blobs). */
  inputJson: z.record(z.string(), z.unknown()),
  sources: z.array(SourceRefSchema).min(1),
  numberCheck: z.object({
    passed: z.boolean(),
    checkedCount: z.number().int().nonnegative(),
    verified: z.array(
      z.object({
        raw: z.string(),
        value: z.number(),
        explicitSign: z.enum(["+", "-"]).nullable(),
        tolerance: z.number(),
        context: z.string(),
        matchedPath: z.string(),
        matchedValue: z.number(),
      }),
    ),
    rejected: z.array(
      z.object({
        raw: z.string(),
        value: z.number(),
        explicitSign: z.enum(["+", "-"]).nullable(),
        tolerance: z.number(),
        context: z.string(),
      }),
    ),
    complianceViolations: z.array(z.string()),
  }),
  status: ApprovalStatusSchema,
  reviewedAt: z.string().datetime().nullable(),
  reviewerNote: z.string().nullable(),
});

export type DraftRecord = z.infer<typeof DraftRecordSchema>;

function draftsPath(): string {
  const dir = process.env.WISSEN_OUTPUTS_DIR
    ? path.resolve(/*turbopackIgnore: true*/ process.env.WISSEN_OUTPUTS_DIR)
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), "outputs");
  return path.join(dir, "drafts.json");
}

async function readAll(): Promise<DraftRecord[]> {
  try {
    const raw = await fs.readFile(draftsPath(), "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("outputs/drafts.json must be an array");
    return parsed.map((d) => DraftRecordSchema.parse(d));
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return [];
    throw err;
  }
}

async function writeAll(records: DraftRecord[]): Promise<void> {
  const file = draftsPath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(records, null, 2) + "\n", "utf8");
}

export async function listDrafts(): Promise<DraftRecord[]> {
  const all = await readAll();
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getDraft(id: string): Promise<DraftRecord | null> {
  const all = await readAll();
  return all.find((d) => d.id === id) ?? null;
}

/**
 * Saves a draft after running the mandatory hard number-check gate.
 * If the check fails, the draft is stored as `rejected_by_check` and blocked from approval.
 */
export async function saveDraft(input: {
  id: string;
  kind: DraftRecord["kind"];
  title: string;
  body: string;
  provider: DraftRecord["provider"];
  model: string;
  inputJson: Record<string, unknown>;
  sources: DraftRecord["sources"];
}): Promise<DraftRecord> {
  const numberCheck: NumberCheckResult = verifyDraftNumbers(input.body, input.inputJson);
  const record: DraftRecord = DraftRecordSchema.parse({
    ...input,
    createdAt: new Date().toISOString(),
    numberCheck,
    status: numberCheck.passed ? "pending_review" : "rejected_by_check",
    reviewedAt: null,
    reviewerNote: null,
  });

  const all = await readAll();
  const idx = all.findIndex((d) => d.id === record.id);
  if (idx >= 0) {
    if (all[idx].status === "approved") {
      throw new Error(`Draft "${record.id}" is already approved and cannot be overwritten.`);
    }
    all[idx] = record;
  } else {
    all.push(record);
  }
  await writeAll(all);
  return record;
}

/**
 * Records a human editorial decision (SPEC Rule 4).
 * Re-runs `verifyDraftNumbers` at approval time so no unverified draft can ever be approved.
 */
export async function decideDraft(
  id: string,
  decision: "approve" | "reject",
  note?: string,
): Promise<DraftRecord> {
  const all = await readAll();
  const idx = all.findIndex((d) => d.id === id);
  if (idx === -1) throw new Error(`Draft "${id}" not found.`);

  const cur = all[idx];
  const freshCheck = verifyDraftNumbers(cur.body, cur.inputJson);

  if (decision === "approve" && !freshCheck.passed) {
    throw new Error(
      `Cannot approve draft "${id}": failed hard number-check (${freshCheck.rejected.length} unverified number(s), ${freshCheck.complianceViolations.length} compliance issue(s)).`,
    );
  }

  all[idx] = {
    ...cur,
    numberCheck: freshCheck,
    status: decision === "approve" ? "approved" : "rejected_by_human",
    reviewedAt: new Date().toISOString(),
    reviewerNote: note?.trim() || null,
  };
  await writeAll(all);
  return all[idx];
}
