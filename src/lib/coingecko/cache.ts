import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { CACHE } from "../config";

/**
 * Short-lived cache for CoinGecko responses (SPEC Section 6).
 * - Used only for rate-limit protection.
 * - TTL is hard-capped below 24 hours.
 * - On Vercel/serverless (where cwd is read-only), automatically uses os.tmpdir().
 * - Lives under .cache/ locally (gitignored). Never commit cached CoinGecko data.
 */

type Entry = { fetchedAt: number; ttlMs: number; body: unknown };

const memory = new Map<string, Entry>();

function root(): string {
  if (process.env.WISSEN_CACHE_DIR) {
    return path.resolve(/*turbopackIgnore: true*/ process.env.WISSEN_CACHE_DIR);
  }
  if (process.env.VERCEL === "1") {
    return path.join(/*turbopackIgnore: true*/ os.tmpdir(), "wissen-coingecko-cache");
  }
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), CACHE.dir);
}

const keyFor = (url: string) =>
  createHash("sha256").update(url).digest("hex").slice(0, 40) + ".json";

export async function cacheGet<T>(url: string): Promise<{ body: T; fetchedAt: number } | null> {
  const k = keyFor(url);
  const mem = memory.get(k);
  if (mem) {
    if (Date.now() - mem.fetchedAt <= mem.ttlMs) {
      return { body: mem.body as T, fetchedAt: mem.fetchedAt };
    }
    memory.delete(k);
  }

  try {
    const raw = await fs.readFile(path.join(/*turbopackIgnore: true*/ root(), k), "utf8");
    const e = JSON.parse(raw) as Entry;
    if (Date.now() - e.fetchedAt > e.ttlMs) return null;
    memory.set(k, e);
    return { body: e.body as T, fetchedAt: e.fetchedAt };
  } catch {
    return null;
  }
}

export async function cacheSet(url: string, body: unknown, ttlSeconds: number = CACHE.ttlSeconds) {
  const ttl = Math.min(ttlSeconds, CACHE.maxTtlSeconds);
  const k = keyFor(url);
  const entry: Entry = { fetchedAt: Date.now(), ttlMs: ttl * 1000, body };
  memory.set(k, entry);
  try {
    await fs.mkdir(root(), { recursive: true });
    await fs.writeFile(path.join(/*turbopackIgnore: true*/ root(), k), JSON.stringify(entry), "utf8");
    void purgeExpired();
  } catch {
    // Non-fatal if filesystem is read-only; in-memory entry still serves within TTL
  }
}

export async function purgeExpired(): Promise<number> {
  for (const [k, e] of memory.entries()) {
    if (Date.now() - e.fetchedAt > e.ttlMs) memory.delete(k);
  }

  let removed = 0;
  let files: string[] = [];
  try {
    files = await fs.readdir(/*turbopackIgnore: true*/ root());
  } catch {
    return 0;
  }
  for (const f of files) {
    const p = path.join(/*turbopackIgnore: true*/ root(), f);
    try {
      const e = JSON.parse(await fs.readFile(p, "utf8")) as Entry;
      if (Date.now() - e.fetchedAt > e.ttlMs) {
        await fs.rm(p, { force: true });
        removed++;
      }
    } catch {
      await fs.rm(p, { force: true });
      removed++;
    }
  }
  return removed;
}

/** Deletes every cached CoinGecko response. Used by scripts/purge_data.ts. */
export async function purgeAll(): Promise<void> {
  memory.clear();
  await fs.rm(root(), { recursive: true, force: true });
}
