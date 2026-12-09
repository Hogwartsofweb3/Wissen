import { COINGECKO } from "../config";
import { cacheGet, cacheSet } from "./cache";

/**
 * Typed CoinGecko client (server-side only: the key must never reach the browser).
 * Every response carries a `source` reference (endpoint + timestamp) so any
 * published figure can link back to its data (SPEC rule 3).
 */

export type Source = { endpoint: string; fetchedAt: string; cached: boolean };
export type Sourced<T> = { data: T; source: Source };

export class CoinGeckoError extends Error {
  constructor(message: string, readonly status: number, readonly endpoint: string) {
    super(message);
  }
}

let lastCall = 0;
let queue: Promise<void> = Promise.resolve();

/** Serialises calls and spaces them out to respect the plan's rate limit. */
function throttle(): Promise<void> {
  /** Analyst plan is 500 RPM (~8.3 req/sec). Keep serverless bursts fast so cold loads stay well inside timeouts. */
  const minInterval = process.env.VERCEL === "1" ? 35 : COINGECKO.minIntervalMs;
  const run = queue.then(async () => {
    const wait = Math.max(0, lastCall + minInterval - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
  });
  queue = run.catch(() => undefined);
  return run;
}

function apiKey(): string {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set. Copy .env.example to .env and add your key.");
  return key;
}

export type GetOptions = {
  params?: Record<string, string | number | boolean | undefined>;
  /** Cache TTL in seconds. Clamped to under 24 hours. Use 0 to skip the cache. */
  ttlSeconds?: number;
};

export async function cgGet<T>(endpoint: string, opts: GetOptions = {}): Promise<Sourced<T>> {
  const base = process.env.COINGECKO_BASE_URL || COINGECKO.baseUrl;
  const url = new URL(base + endpoint);
  for (const [k, v] of Object.entries(opts.params ?? {})) {
    if (v !== undefined) url.searchParams.set(k, String(v));
  }
  const full = url.toString();
  // Cache key never includes the API key.
  if (opts.ttlSeconds !== 0) {
    const hit = await cacheGet<T>(full);
    if (hit) {
      return { data: hit.body, source: { endpoint: endpoint + url.search, fetchedAt: new Date(hit.fetchedAt).toISOString(), cached: true } };
    }
  }

  let attempt = 0;
  for (;;) {
    await throttle();
    const res = await fetch(full, { headers: { "x-cg-pro-api-key": apiKey(), accept: "application/json" } });
    if (res.status === 408 || res.status === 429 || res.status >= 500) {
      if (attempt++ < COINGECKO.maxRetries) {
        const retryAfter = Number(res.headers.get("retry-after")) || Math.min(4, 2 ** attempt);
        await new Promise((r) => setTimeout(r, retryAfter * 1000));
        continue;
      }
    }
    if (!res.ok) {
      const text = (await res.text()).slice(0, 200);
      throw new CoinGeckoError(`CoinGecko ${res.status} on ${endpoint}: ${text}`, res.status, endpoint);
    }
    const body = (await res.json()) as T;
    if (opts.ttlSeconds !== 0) await cacheSet(full, body, opts.ttlSeconds);
    return { data: body, source: { endpoint: endpoint + url.search, fetchedAt: new Date().toISOString(), cached: false } };
  }
}
