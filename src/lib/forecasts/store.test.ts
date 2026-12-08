import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { MEMO_PROGRAM_ID } from "../solana/config";
import { formatMemoText } from "../solana/memo";
import type { TokenForecastPayload } from "./schema";
import { attachStamp, createForecast, getForecast, listForecasts, recordScore, summarizeScorecard } from "./store";

let dir = "";

const samplePayload: TokenForecastPayload = {
  version: 1,
  kind: "token",
  id: "w-test-2026-12-08-jup",
  createdAt: "2026-12-08T12:00:00.000Z",
  expiresAt: "2026-12-15T12:00:00.000Z",
  horizonDays: 7,
  sector: "DeFi",
  tokenId: "jupiter-exchange-solana",
  symbol: "jup",
  tokenName: "Jupiter",
  solanaAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  direction: "upside",
  entryPriceUsd: 1.0,
  targetPriceUsd: 1.25,
  invalidationPriceUsd: 0.85,
  bullCase: "DEX aggregator routing volume holds share across Solana liquidity venues.",
  bearCase: "Broad ecosystem drawdown compresses fee multiples across Solana DeFi.",
  riskFlags: ["High beta to SOL"],
  sources: [{ endpoint: "/coins/markets?ids=jupiter-exchange-solana", fetchedAt: "2026-12-08T12:00:00.000Z" }],
  disclaimer: "Research only, not financial advice.",
};

beforeAll(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "wissen-forecasts-test-"));
  process.env.WISSEN_OUTPUTS_DIR = dir;
});

afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true });
  delete process.env.WISSEN_OUTPUTS_DIR;
});

describe("immutable forecast store", () => {
  it("creates a forecast, computes its SHA-256 hash, and refuses edits/duplicates", async () => {
    const rec = await createForecast(samplePayload);
    expect(rec.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(rec.stamp).toBeNull();
    await expect(createForecast(samplePayload)).rejects.toThrow(/immutable/i);
  });

  it("rejects invalid price level ordering", async () => {
    await expect(
      createForecast({
        ...samplePayload,
        id: "w-bad-levels",
        entryPriceUsd: 1.0,
        targetPriceUsd: 0.9, // invalid for upside
        invalidationPriceUsd: 0.8,
      }),
    ).rejects.toThrow(/Upside thesis/);
  });

  it("attaches a Solana Memo stamp once and refuses to replace it", async () => {
    const rec = (await getForecast(samplePayload.id))!;
    const stamp = {
      cluster: "devnet" as const,
      programId: MEMO_PROGRAM_ID,
      signature: "5".repeat(88),
      memoText: formatMemoText(rec.id, rec.hash),
      signer: "11111111111111111111111111111111",
      slot: 12345,
      stampedAt: "2026-12-08T12:01:00.000Z",
      explorerUrl: `https://explorer.solana.com/tx/${"5".repeat(88)}?cluster=devnet`,
    };
    const stamped = await attachStamp(rec.id, stamp);
    expect(stamped.stamp?.signature).toBe(stamp.signature);
    await expect(attachStamp(rec.id, stamp)).rejects.toThrow(/already stamped/i);
  });

  it("allows Open updates, locks finalized Hit/Miss scores, and summarizes the scorecard", async () => {
    await recordScore(samplePayload.id, {
      status: "Open",
      scoredAt: "2026-12-09T12:00:00.000Z",
      currentPriceUsd: 1.1,
      returnPct: 10,
      reason: "Open +10%",
      sources: [{ endpoint: "/coins/markets", fetchedAt: "2026-12-09T12:00:00.000Z" }],
    });

    await recordScore(samplePayload.id, {
      status: "Hit",
      scoredAt: "2026-12-10T12:00:00.000Z",
      currentPriceUsd: 1.3,
      returnPct: 30,
      reason: "Target reached",
      sources: [{ endpoint: "/coins/markets", fetchedAt: "2026-12-10T12:00:00.000Z" }],
    });

    await expect(
      recordScore(samplePayload.id, {
        status: "Miss",
        scoredAt: "2026-12-11T12:00:00.000Z",
        currentPriceUsd: 0.7,
        returnPct: -30,
        reason: "Attempted overwrite",
        sources: [{ endpoint: "/coins/markets", fetchedAt: "2026-12-11T12:00:00.000Z" }],
      }),
    ).rejects.toThrow(/already finalized/i);

    const all = await listForecasts();
    const summary = summarizeScorecard(all);
    expect(summary).toEqual({
      total: 1,
      stamped: 1,
      hits: 1,
      misses: 0,
      open: 0,
      hitRatePct: 100,
    });
  });
});
