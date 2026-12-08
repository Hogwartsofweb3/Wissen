import { z } from "zod";
import { SECTORS } from "../config";

/**
 * Forecast schemas (SPEC Rules 4, 5, 9).
 *
 * The `payload` is hashed as canonical JSON and stamped on Solana via the Memo
 * program. Once logged, the payload and its hash are immutable: Wissen never
 * edits a forecast, only attaches a Memo stamp and later Score evaluations.
 *
 * Research framing (SPEC Section 9): forecasts always carry a bull case,
 * bear case and invalidation level, and never say "buy".
 */

export const SourceRefSchema = z.object({
  endpoint: z.string().min(1),
  fetchedAt: z.string().datetime(),
});
export type SourceRef = z.infer<typeof SourceRefSchema>;

export const SectorEnum = z.enum(SECTORS);

export const TokenForecastPayloadSchema = z.object({
  version: z.literal(1),
  kind: z.literal("token"),
  id: z.string().min(3).max(64),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  horizonDays: z.number().int().positive(),
  sector: SectorEnum,
  tokenId: z.string().min(1),
  symbol: z.string().min(1),
  tokenName: z.string().min(1),
  solanaAddress: z.string().min(20),
  /** Research direction: upside thesis (target > entry > invalidation) or downside thesis (target < entry < invalidation). */
  direction: z.enum(["upside", "downside"]),
  entryPriceUsd: z.number().positive(),
  targetPriceUsd: z.number().positive(),
  invalidationPriceUsd: z.number().positive(),
  bullCase: z.string().min(10),
  bearCase: z.string().min(10),
  riskFlags: z.array(z.string()),
  sources: z.array(SourceRefSchema).min(1),
  disclaimer: z.literal("Research only, not financial advice."),
});

export const SectorForecastPayloadSchema = z.object({
  version: z.literal(1),
  kind: z.literal("sector"),
  id: z.string().min(3).max(64),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  horizonDays: z.number().int().positive(),
  sector: SectorEnum,
  /** Expected direction of market-share shift over the horizon. */
  expectedDirection: z.enum(["gain", "lose"]),
  /** Baseline sector share of tracked Solana market cap when logged (%). */
  baselineSharePct: z.number().min(0).max(100),
  /** Minimum Rotation Delta (in percentage points) to count as a Hit. Positive for gain, negative for lose. */
  targetDeltaPp: z.number(),
  rationale: z.string().min(10),
  invalidationNote: z.string().min(5),
  sources: z.array(SourceRefSchema).min(1),
  disclaimer: z.literal("Research only, not financial advice."),
});

export const ForecastPayloadSchema = z.discriminatedUnion("kind", [
  TokenForecastPayloadSchema,
  SectorForecastPayloadSchema,
]);

export type TokenForecastPayload = z.infer<typeof TokenForecastPayloadSchema>;
export type SectorForecastPayload = z.infer<typeof SectorForecastPayloadSchema>;
export type ForecastPayload = z.infer<typeof ForecastPayloadSchema>;

export const SolanaClusterSchema = z.enum(["devnet", "mainnet-beta"]);
export type SolanaCluster = z.infer<typeof SolanaClusterSchema>;

export const MemoStampSchema = z.object({
  cluster: SolanaClusterSchema,
  programId: z.string(),
  signature: z.string().min(32),
  memoText: z.string().min(1),
  signer: z.string().min(20),
  slot: z.number().int().nonnegative().optional(),
  stampedAt: z.string().datetime(),
  explorerUrl: z.string().url(),
});
export type MemoStamp = z.infer<typeof MemoStampSchema>;

export const ForecastStatusSchema = z.enum(["Open", "Hit", "Miss"]);
export type ForecastStatus = z.infer<typeof ForecastStatusSchema>;

export const ForecastScoreSchema = z.object({
  status: ForecastStatusSchema,
  scoredAt: z.string().datetime(),
  /** For token forecasts: fresh price in USD. */
  currentPriceUsd: z.number().positive().optional(),
  /** For token forecasts: return from entry price in percent. */
  returnPct: z.number().optional(),
  /** For token forecasts: high/low observed during the forecast window if history was checked. */
  observedHighUsd: z.number().positive().optional(),
  observedLowUsd: z.number().positive().optional(),
  /** For sector forecasts: fresh Rotation Delta in percentage points. */
  actualDeltaPp: z.number().optional(),
  /** For sector forecasts: fresh share of tracked Solana market cap (%). */
  actualSharePct: z.number().optional(),
  reason: z.string().min(1),
  sources: z.array(SourceRefSchema).min(1),
});
export type ForecastScore = z.infer<typeof ForecastScoreSchema>;

export const ForecastRecordSchema = z.object({
  id: z.string().min(3).max(64),
  /** SHA-256 hex digest of canonicalJson(payload). */
  hash: z.string().regex(/^[a-f0-9]{64}$/),
  payload: ForecastPayloadSchema,
  stamp: MemoStampSchema.nullable(),
  score: ForecastScoreSchema.nullable(),
  scoreHistory: z.array(ForecastScoreSchema).default([]),
});
export type ForecastRecord = z.infer<typeof ForecastRecordSchema>;

/** Validates price level ordering for a token forecast payload. */
export function assertValidPriceLevels(p: TokenForecastPayload): void {
  if (p.direction === "upside") {
    if (!(p.targetPriceUsd > p.entryPriceUsd && p.entryPriceUsd > p.invalidationPriceUsd)) {
      throw new Error(
        `Upside thesis requires target (${p.targetPriceUsd}) > entry (${p.entryPriceUsd}) > invalidation (${p.invalidationPriceUsd}).`,
      );
    }
  } else {
    if (!(p.targetPriceUsd < p.entryPriceUsd && p.entryPriceUsd < p.invalidationPriceUsd)) {
      throw new Error(
        `Downside thesis requires target (${p.targetPriceUsd}) < entry (${p.entryPriceUsd}) < invalidation (${p.invalidationPriceUsd}).`,
      );
    }
  }
}
