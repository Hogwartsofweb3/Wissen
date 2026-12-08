import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { CACHE } from "../config";

/**
 * Short-lived file cache for CoinGecko responses (SPEC section 6).
 * - Used only for rate-limit protection.
 * - TTL is clamped below 24 hours.
 * - Expired entries are purged on every write.
 * - Lives under .cache/, which is gitignored. Never commit it.
 */

type Entry = { fetchedAt: number; ttlMs: number; body: unknown };

const root = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.WISSEN_CACHE_DIR || CACHE.dir);

const keyFor = (url: string) =>
  createHash("sha256").update(url).digest("hex").slice(0, 40) + ".json";

export async function cacheGet<T>(url: string): Promise<{ body: T; fetchedAt: number } | null> {
  try {
    const raw = await fs.readFile(path.join(root(), keyFor(url)), "utf8");
    const e = JSON.parse(raw) as Entry;
    if (Date.now() - e.fetchedAt > e.ttlMs) return null;
    return { body: e.body as T, fetchedAt: e.fetchedAt };
  } catch {
    return null;
  }
}

export async function cacheSet(url: string, body: unknown, ttlSeconds: number = CACHE.ttlSeconds) {
  const ttl = Math.min(ttlSeconds, CACHE.maxTtlSeconds);
  await fs.mkdir(root(), { recursive: true });
  const entry: Entry = { fetchedAt: Date.now(), ttlMs: ttl * 1000, body };
  await fs.writeFile(path.join(root(), keyFor(url)), JSON.stringify(entry), "utf8");
  void purgeExpired();
}

export async function purgeExpired(): Promise<number> {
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
  await fs.rm(root(), { recursive: true, force: true });
}
