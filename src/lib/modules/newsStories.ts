import {
  insights,
  marketsByIds,
  news,
  onchainTokensMulti,
  type InsightItem,
  type NewsItem,
} from "../coingecko/endpoints";
import { SourceLog, type SourceSummary } from "../coingecko/sources";
import type { UniverseToken } from "../universe/build";
import { num } from "../util";

export type NewsStory = {
  id: string;
  headline: string;
  url: string;
  sourceName: string;
  postedAt: string;
  triggerCoinId: string;
  triggerSymbol: string;
  triggerName: string;
  sector: string;
  /** Computed live metrics surrounding the headline trigger. */
  priceUsd: number;
  change24hPct: number | null;
  change7dPct: number | null;
  marketCapUsd: number;
  solanaLiquidityUsd: number | null;
  solanaVolume24hUsd: number | null;
  /** Matching CoinGecko AI Coin Insights for the triggered asset. */
  insights: { title: string; description: string; postedAt: string }[];
  /** Pure code-computed evidence summary around the headline. */
  evidenceLine: string;
  disclaimer: "Research only, not financial advice.";
};

export type NewsStoriesResult = {
  generatedAt: string;
  stories: NewsStory[];
  sources: SourceSummary[];
};

const WSOL_ADDRESS = "So11111111111111111111111111111111111111112";

/** Pure matcher: links a news headline to a tracked Solana coin ID when possible. */
export function matchHeadlineToCoin(
  item: NewsItem,
  universeById: Map<string, UniverseToken>,
): string | null {
  for (const cid of item.related_coin_ids ?? []) {
    if (cid === "solana" || universeById.has(cid)) return cid;
  }
  const titleLower = item.title.toLowerCase();
  if (/\bsolana\b|\bsol\b/.test(titleLower)) return "solana";
  for (const tok of universeById.values()) {
    if (tok.name.length >= 4 && titleLower.includes(tok.name.toLowerCase())) return tok.id;
  }
  return null;
}

/**
 * Builds evidence-backed News Stories (SPEC Section 3.6):
 * Uses CoinGecko `GET /news` headlines as triggers, then wraps each headline
 * with fresh price, 24h/7d change, Solana onchain liquidity, and `GET /insights`.
 */
export async function buildNewsStories(opts: {
  universeTokens?: UniverseToken[];
  limit?: number;
  log?: (msg: string) => void;
} = {}): Promise<NewsStoriesResult> {
  const say = opts.log ?? (() => undefined);
  const sources = new SourceLog();
  const limit = opts.limit ?? 6;
  const uniById = new Map((opts.universeTokens ?? []).map((u) => [u.id, u]));

  say("Fetching CoinGecko /news triggers for Solana & leading tokens...");
  const topCoinIds = ["solana", ...(opts.universeTokens ?? []).slice(0, 4).map((t) => t.id)];

  const rawNews: { item: NewsItem; forcedCoinId?: string }[] = [];
  const seenUrls = new Set<string>();

  for (const cid of topCoinIds) {
    try {
      const res = await news(cid);
      sources.add(res.source);
      for (const item of res.data) {
        if (seenUrls.has(item.url)) continue;
        seenUrls.add(item.url);
        rawNews.push({ item, forcedCoinId: cid });
      }
    } catch {
      // non-fatal if a specific coin has no news
    }
  }

  // Also check unfiltered /news for any headline matching our Solana universe
  try {
    const gen = await news();
    sources.add(gen.source);
    for (const item of gen.data) {
      if (seenUrls.has(item.url)) continue;
      const matched = matchHeadlineToCoin(item, uniById);
      if (matched) {
        seenUrls.add(item.url);
        rawNews.push({ item, forcedCoinId: matched });
      }
    }
  } catch {
    // non-fatal
  }

  // Keep the most recent headlines up to `limit`
  const selected = rawNews
    .sort((a, b) => b.item.posted_at.localeCompare(a.item.posted_at))
    .slice(0, limit);

  const triggeredCoinIds = [...new Set(selected.map((s) => s.forcedCoinId || "solana"))];

  // Fetch live price & 7d move for every triggered coin
  const mktById = new Map<string, { name: string; symbol: string; price: number; mcap: number; c24: number | null; c7d: number | null }>();
  if (triggeredCoinIds.length) {
    const mkt = await marketsByIds(triggeredCoinIds, 15 * 60);
    sources.add(mkt.source);
    for (const row of mkt.data) {
      mktById.set(row.id, {
        name: row.name,
        symbol: row.symbol,
        price: row.current_price,
        mcap: row.market_cap,
        c24: typeof row.price_change_percentage_24h_in_currency === "number" ? row.price_change_percentage_24h_in_currency : null,
        c7d: typeof row.price_change_percentage_7d_in_currency === "number" ? row.price_change_percentage_7d_in_currency : null,
      });
    }
  }

  // Fetch Solana onchain liquidity for triggered coins
  const addrByCoin = new Map<string, string>();
  for (const cid of triggeredCoinIds) {
    if (cid === "solana") addrByCoin.set("solana", WSOL_ADDRESS);
    else if (uniById.get(cid)?.address) addrByCoin.set(cid, uniById.get(cid)!.address);
  }
  const onchainByAddr = new Map<string, { liq: number; vol24: number }>();
  const addrs = [...new Set(addrByCoin.values())];
  if (addrs.length) {
    try {
      const oc = await onchainTokensMulti(addrs.slice(0, 30));
      sources.add(oc.source);
      for (const d of oc.data.data) {
        onchainByAddr.set(d.attributes.address, {
          liq: num(d.attributes.total_reserve_in_usd),
          vol24: num(d.attributes.volume_usd?.h24),
        });
      }
    } catch {
      // non-fatal
    }
  }

  // Fetch CoinGecko AI Coin Insights per triggered coin
  const insightsByCoin = new Map<string, InsightItem[]>();
  for (const cid of triggeredCoinIds) {
    try {
      const ins = await insights(cid);
      sources.add(ins.source);
      insightsByCoin.set(cid, ins.data.slice(0, 2));
    } catch {
      insightsByCoin.set(cid, []);
    }
  }

  const stories: NewsStory[] = selected.map(({ item, forcedCoinId }, i) => {
    const coinId = forcedCoinId || "solana";
    const m = mktById.get(coinId);
    const uni = uniById.get(coinId);
    const addr = addrByCoin.get(coinId);
    const oc = addr ? onchainByAddr.get(addr) : undefined;
    const coinInsights = insightsByCoin.get(coinId) ?? [];

    const symbol = (m?.symbol ?? uni?.symbol ?? coinId).toUpperCase();
    const price = m?.price ?? 0;
    const c24 = m?.c24 ?? null;
    const c7d = m?.c7d ?? null;
    const liq = oc?.liq ?? uni?.solanaLiquidityUsd ?? null;
    const vol = oc?.vol24 ?? uni?.solanaVolume24hUsd ?? null;

    const fmtPrice = price >= 10 ? `$${price.toFixed(2)}` : `$${price.toPrecision(4)}`;
    const c7Str = c7d !== null ? `${c7d >= 0 ? "+" : ""}${c7d.toFixed(1)}% over 7d` : "7d change n/a";
    const liqStr = liq ? `$${(liq / 1e6).toFixed(1)}M Solana DEX liquidity` : "Solana liquidity tracked";

    return {
      id: `news-${item.posted_at.slice(0, 10)}-${i + 1}`,
      headline: item.title,
      url: item.url,
      sourceName: item.source_name,
      postedAt: item.posted_at,
      triggerCoinId: coinId,
      triggerSymbol: symbol,
      triggerName: m?.name ?? uni?.name ?? "Solana",
      sector: uni?.sector ?? "Ecosystem",
      priceUsd: price,
      change24hPct: c24,
      change7dPct: c7d,
      marketCapUsd: m?.mcap ?? uni?.marketCapUsd ?? 0,
      solanaLiquidityUsd: liq,
      solanaVolume24hUsd: vol,
      insights: coinInsights.map((x) => ({
        title: x.title,
        description: x.description,
        postedAt: x.posted_at,
      })),
      evidenceLine: `${symbol} trades at ${fmtPrice} (${c7Str}) backed by ${liqStr}.`,
      disclaimer: "Research only, not financial advice.",
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    stories,
    sources: sources.summary(),
  };
}
