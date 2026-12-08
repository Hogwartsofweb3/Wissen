import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { decideDraft, saveDraft } from "./drafts";

let dir = "";
const src = [{ endpoint: "/coins/markets", fetchedAt: "2026-12-08T20:00:00.000Z" }];
const json = { report: { tokenCount: 86, leader: "RWA", deltaPp: 0.71 } };

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "wissen-drafts-test-"));
  process.env.WISSEN_OUTPUTS_DIR = dir;
});

afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
  delete process.env.WISSEN_OUTPUTS_DIR;
});

describe("draft store & human approval gate", () => {
  it("blocks approval when a draft contains any unverified number", async () => {
    const bad = await saveDraft({
      id: "draft-bad-1",
      kind: "weekly_note",
      title: "Bad Draft",
      body: "Across 86 tokens, RWA gained +0.71pp and could double 200% soon. Research only, not financial advice.",
      provider: "claude",
      model: "claude-sonnet-4-5-20250929",
      inputJson: json,
      sources: src,
    });
    expect(bad.status).toBe("rejected_by_check");
    expect(bad.numberCheck.passed).toBe(false);
    await expect(decideDraft("draft-bad-1", "approve")).rejects.toThrow(/failed hard number-check/i);
  });

  it("allows human approval only after passing the number-check gate", async () => {
    const good = await saveDraft({
      id: "draft-good-1",
      kind: "weekly_note",
      title: "Weekly Rotation Note",
      body: "Across 86 verified Solana tokens, RWA led rotation with +0.71pp. Research only, not financial advice.",
      provider: "claude",
      model: "claude-sonnet-4-5-20250929",
      inputJson: json,
      sources: src,
    });
    expect(good.status).toBe("pending_review");

    const approved = await decideDraft("draft-good-1", "approve", "Checked and ready.");
    expect(approved.status).toBe("approved");
    expect(approved.reviewerNote).toBe("Checked and ready.");
  });
});
