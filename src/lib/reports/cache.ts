import { promises as fs } from "node:fs";
import path from "node:path";
import { CACHE } from "../config";

/**
 * Reads/writes short-lived computed view bundles under `.cache/reports/`.
 * Strictly enforces SPEC Section 6 (< 24h TTL, gitignored, purged via `npm run purge`).
 */

function reportPath(name: string): string {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), ".cache", "reports", `${name}.json`);
}

export async function readShortReport<T extends { generatedAt: string }>(
  name: string,
  maxAgeSeconds: number = CACHE.maxTtlSeconds,
): Promise<T | null> {
  try {
    const raw = await fs.readFile(reportPath(name), "utf8");
    const parsed = JSON.parse(raw) as T;
    const ageMs = Date.now() - Date.parse(parsed.generatedAt);
    const limitMs = Math.min(maxAgeSeconds, CACHE.maxTtlSeconds) * 1000;
    if (ageMs >= 0 && ageMs < limitMs) return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function writeShortReport<T>(name: string, data: T): Promise<string> {
  const file = reportPath(name);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2), "utf8");
  return file;
}
