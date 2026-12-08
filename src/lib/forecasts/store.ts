import { promises as fs } from "node:fs";
import path from "node:path";
import { hashForecastPayload } from "./hash";
import {
  assertValidPriceLevels,
  ForecastPayloadSchema,
  ForecastRecordSchema,
  ForecastScoreSchema,
  MemoStampSchema,
  type ForecastPayload,
  type ForecastRecord,
  type ForecastScore,
  type MemoStamp,
} from "./schema";

/**
 * Immutable store for Wissen's own outputs (SPEC Rule 5 & Section 6).
 *
 * Stores ONLY our own outputs (forecasts, SHA-256 hashes, Memo transaction
 * metadata, and Hit/Miss/Open scores) — never raw CoinGecko API responses.
 * Lives in `outputs/forecasts.json` (overridable via WISSEN_OUTPUTS_DIR for tests).
 */

function storePath(): string {
  const dir = process.env.WISSEN_OUTPUTS_DIR
    ? path.resolve(process.env.WISSEN_OUTPUTS_DIR)
    : path.resolve(process.cwd(), "outputs");
  return path.join(dir, "forecasts.json");
}

async function readAllRaw(): Promise<ForecastRecord[]> {
  try {
    const raw = await fs.readFile(storePath(), "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("outputs/forecasts.json must be a JSON array");
    return parsed.map((item) => ForecastRecordSchema.parse(item));
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return [];
    throw err;
  }
}

async function writeAllRaw(records: ForecastRecord[]): Promise<void> {
  const file = storePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(records, null, 2) + "\n", "utf8");
}

export async function listForecasts(): Promise<ForecastRecord[]> {
  const all = await readAllRaw();
  return all.sort((a, b) => b.payload.createdAt.localeCompare(a.payload.createdAt));
}

export async function getForecast(id: string): Promise<ForecastRecord | null> {
  const all = await readAllRaw();
  return all.find((r) => r.id === id) ?? null;
}

/**
 * Logs a new immutable forecast record and computes its canonical SHA-256 hash.
 * Throws if a forecast with the same ID already exists (forecasts are never edited).
 */
export async function createForecast(input: ForecastPayload): Promise<ForecastRecord> {
  const payload = ForecastPayloadSchema.parse(input);
  if (payload.kind === "token") assertValidPriceLevels(payload);

  const all = await readAllRaw();
  if (all.some((r) => r.id === payload.id)) {
    throw new Error(`Forecast "${payload.id}" already exists. Forecasts are immutable and cannot be overwritten.`);
  }

  const { hash } = hashForecastPayload(payload);
  const record: ForecastRecord = {
    id: payload.id,
    hash,
    payload,
    stamp: null,
    score: null,
    scoreHistory: [],
  };

  all.push(record);
  await writeAllRaw(all);
  return record;
}

/**
 * Attaches the on-chain Solana Memo stamp to an existing forecast.
 * Once stamped, a forecast's stamp is immutable and cannot be replaced.
 */
export async function attachStamp(id: string, stampInput: MemoStamp): Promise<ForecastRecord> {
  const stamp = MemoStampSchema.parse(stampInput);
  const all = await readAllRaw();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error(`Forecast "${id}" not found.`);
  if (all[idx].stamp) {
    throw new Error(`Forecast "${id}" is already stamped (${all[idx].stamp!.signature}). Stamps are immutable.`);
  }
  if (!stamp.memoText.includes(all[idx].hash)) {
    throw new Error(`Memo text does not contain the forecast hash ${all[idx].hash}.`);
  }

  // Re-verify integrity of the stored payload before attaching a stamp.
  const { hash } = hashForecastPayload(all[idx].payload);
  if (hash !== all[idx].hash) {
    throw new Error(`Integrity check failed for "${id}": stored payload hash does not match record hash.`);
  }

  all[idx] = { ...all[idx], stamp };
  await writeAllRaw(all);
  return all[idx];
}

/**
 * Records a fresh score evaluation on an existing forecast without touching its
 * payload, hash, or Memo stamp. Once resolved as Hit or Miss, final status is locked.
 */
export async function recordScore(id: string, scoreInput: ForecastScore): Promise<ForecastRecord> {
  const score = ForecastScoreSchema.parse(scoreInput);
  const all = await readAllRaw();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error(`Forecast "${id}" not found.`);

  const cur = all[idx];
  if (cur.score && cur.score.status !== "Open") {
    throw new Error(`Forecast "${id}" is already finalized as ${cur.score.status} and cannot be re-scored.`);
  }

  all[idx] = {
    ...cur,
    score,
    scoreHistory: [...cur.scoreHistory, score],
  };
  await writeAllRaw(all);
  return all[idx];
}

export type ScorecardSummary = {
  total: number;
  stamped: number;
  hits: number;
  misses: number;
  open: number;
  /** Hit rate across finalized (Hit + Miss) forecasts, in percent. Null when none finalized. */
  hitRatePct: number | null;
};

export function summarizeScorecard(records: ForecastRecord[]): ScorecardSummary {
  let stamped = 0;
  let hits = 0;
  let misses = 0;
  let open = 0;
  for (const r of records) {
    if (r.stamp) stamped++;
    const st = r.score?.status ?? "Open";
    if (st === "Hit") hits++;
    else if (st === "Miss") misses++;
    else open++;
  }
  const finalized = hits + misses;
  return {
    total: records.length,
    stamped,
    hits,
    misses,
    open,
    hitRatePct: finalized > 0 ? (hits / finalized) * 100 : null,
  };
}
