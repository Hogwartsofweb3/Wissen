import type { Source } from "./client";

/** Collapses an endpoint into a readable family, e.g. /coins/{id}/market_chart. */
function family(endpoint: string): string {
  const path = endpoint.split("?")[0];
  return path
    .replace(/^\/coins\/(?!markets|list|categories|top_gainers_losers)[^/]+\//, "/coins/{id}/")
    .replace(/^\/onchain\/networks\/solana\/tokens\/multi\/.*$/, "/onchain/networks/solana/tokens/multi/{addresses}")
    .replace(/^\/onchain\/networks\/solana\/tokens\/[^/]+\/(pools|info|top_holders)$/, "/onchain/networks/solana/tokens/{address}/$1");
}

export type SourceSummary = {
  endpoint: string;
  example: string;
  calls: number;
  cachedCalls: number;
  firstFetchedAt: string;
  lastFetchedAt: string;
};

/** Collects the source reference of every CoinGecko call behind a result (SPEC rule 3). */
export class SourceLog {
  private map = new Map<string, SourceSummary>();

  add(s: Source) {
    const key = family(s.endpoint);
    const cur = this.map.get(key);
    if (!cur) {
      this.map.set(key, {
        endpoint: key,
        example: s.endpoint,
        calls: 1,
        cachedCalls: s.cached ? 1 : 0,
        firstFetchedAt: s.fetchedAt,
        lastFetchedAt: s.fetchedAt,
      });
      return;
    }
    cur.calls++;
    if (s.cached) cur.cachedCalls++;
    if (s.fetchedAt < cur.firstFetchedAt) cur.firstFetchedAt = s.fetchedAt;
    if (s.fetchedAt > cur.lastFetchedAt) cur.lastFetchedAt = s.fetchedAt;
  }

  summary(): SourceSummary[] {
    return [...this.map.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint));
  }
}
