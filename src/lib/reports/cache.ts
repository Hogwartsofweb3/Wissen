import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { CACHE } from "../config";

/**
 * Reads/writes short-lived computed view bundles.
 * Uses `.cache/reports/` locally (gitignored) and `os.tmpdir()/wissen-reports`
 * on Vercel/serverless, plus an in-memory map. Strictly enforces < 24h TTL (SPEC Section 6).
 */

const memReports = new Map<string, { generatedAt: string; data: unknown }>();

function reportPath(name: string): string {
  if (process.env.VERCEL === "1") {
    return path.join(/*turbopackIgnore: true*/ os.tmpdir(), "wissen-reports", `${name}.json`);
  }
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), ".cache", "reports", `${name}.json`);
}

export async function readShortReport<T extends { generatedAt: string }>(
  name: string,
  maxAgeSeconds: number = CACHE.maxTtlSeconds,
): Promise<T | null> {
  const limitMs = Math.min(maxAgeSeconds, CACHE.maxTtlSeconds) * 1000;
  const mem = memReports.get(name);
  if (mem) {
    const ageMs = Date.now() - Date.parse(mem.generatedAt);
    if (ageMs >= 0 && ageMs < limitMs) return mem.data as T;
    memReports.delete(name);
  }

  try {
    const raw = await fs.readFile(reportPath(name), "utf8");
    const parsed = JSON.parse(raw) as T;
    const ageMs = Date.now() - Date.parse(parsed.generatedAt);
    if (ageMs >= 0 && ageMs < limitMs) {
      memReports.set(name, { generatedAt: parsed.generatedAt, data: parsed });
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeShortReport<T extends { generatedAt?: string }>(name: string, data: T): Promise<string> {
  memReports.set(name, { generatedAt: data.generatedAt ?? new Date().toISOString(), data });
  const file = reportPath(name);
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Non-fatal if read-only; in-memory cache still holds the short-lived report
  }
  return file;
}
