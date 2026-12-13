import { cgGet, type Source } from "./client";

/** Thin typed wrappers over endpoints CONFIRMED in SPEC section 7. */

export type MarketRow = {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  market_cap: number;
  fully_diluted_valuation?: number | null;
  circulating_supply?: number | null;
  total_supply?: number | null;
  max_supply?: number | null;
  total_volume: number;
  price_change_percentage_24h_in_currency?: number;
  price_change_percentage_7d_in_currency?: number;
};

export const ping = () => cgGet<{ gecko_says: string }>("/ping", { ttlSeconds: 0 });

export const marketsByCategory = (category: string, page: number) =>
  cgGet<MarketRow[]>("/coins/markets", {
    params: {
      vs_currency: "usd",
      category,
      order: "market_cap_desc",
      per_page: 250,
      page,
      price_change_percentage: "24h,7d",
    },
  });

/** Fresh market rows by explicit CoinGecko coin IDs. Used by the scorer with ttlSeconds: 0. */
export const marketsByIds = (ids: string[], ttlSeconds = 0) =>
  cgGet<MarketRow[]>("/coins/markets", {
    params: {
      vs_currency: "usd",
      ids: ids.join(","),
      per_page: Math.max(1, ids.length),
      price_change_percentage: "24h,7d",
    },
    ttlSeconds,
  });

export type MarketChart = {
  prices: [number, number][];
  market_caps: [number, number][];
  total_volumes: [number, number][];
};

export const marketChart = (id: string, days: number) =>
  cgGet<MarketChart>(`/coins/${id}/market_chart`, {
    params: { vs_currency: "usd", days, interval: "daily" },
  });

export type CoinListItem = { id: string; symbol: string; name: string; platforms?: Record<string, string> };
export const coinListWithPlatforms = () =>
  cgGet<CoinListItem[]>("/coins/list", { params: { include_platform: true }, ttlSeconds: 6 * 3600 });

export type NewsItem = {
  title: string;
  url: string;
  author: string | null;
  posted_at: string;
  type: string;
  source_name: string;
  related_coin_ids: string[];
};
export const news = (coinId?: string) => cgGet<NewsItem[]>("/news", { params: { coin_id: coinId } });

export type InsightItem = { title: string; description: string; related_coin_ids: string[]; posted_at: string };
export const insights = (coinId?: string) => cgGet<InsightItem[]>("/insights", { params: { coin_id: coinId } });

/** All pages of a category's markets, up to maxPages (250 tokens per page). */
export async function allMarkets(category: string, maxPages: number, onSource?: (s: Source) => void): Promise<MarketRow[]> {
  const rows: MarketRow[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const r = await marketsByCategory(category, page);
    onSource?.(r.source);
    rows.push(...r.data);
    if (r.data.length < 250) break;
  }
  return rows;
}

export type OnchainTokenAttrs = {
  address: string;
  symbol: string;
  name: string;
  coingecko_coin_id: string | null;
  price_usd: string | null;
  total_reserve_in_usd: string | null;
  volume_usd: { h24?: string } | null;
  market_cap_usd: string | null;
  fdv_usd: string | null;
};

/** Up to 30 Solana token addresses per call. total_reserve_in_usd is liquidity across Solana pools. */
export const onchainTokensMulti = (addresses: string[]) =>
  cgGet<{ data: { attributes: OnchainTokenAttrs }[] }>(`/onchain/networks/solana/tokens/multi/${addresses.join(",")}`);

export type OnchainPoolAttrs = {
  address: string;
  name: string;
  pool_created_at: string;
  reserve_in_usd: string;
  volume_usd: { h24?: string } | null;
};

export const onchainTokenPools = (address: string) =>
  cgGet<{ data: { attributes: OnchainPoolAttrs }[] }>(`/onchain/networks/solana/tokens/${address}/pools`);

export type OnchainTokenInfoAttrs = {
  address: string;
  name: string;
  symbol: string;
  coingecko_coin_id: string | null;
  gt_score: number | null;
  gt_verified?: boolean | null;
  holders?: { count?: number; distribution_percentage?: Record<string, string> } | null;
  mint_authority: string | null;
  freeze_authority: string | null;
  is_honeypot: boolean | null;
  categories?: string[];
  description?: string | null;
};

export const onchainTokenInfo = (address: string) =>
  cgGet<{ data: { attributes: OnchainTokenInfoAttrs } }>(`/onchain/networks/solana/tokens/${address}/info`);

export type TopHolderEntry = {
  rank?: number;
  address?: string;
  label?: string | null;
  amount?: string;
  percentage?: string | number;
};

export type OnchainTopHoldersAttrs = {
  last_updated_at?: string | null;
  holders?: TopHolderEntry[];
};

export const onchainTokenTopHolders = (address: string) =>
  cgGet<{ data: { attributes: OnchainTopHoldersAttrs } }>(`/onchain/networks/solana/tokens/${address}/top_holders`);

export type TopGainerLoserRow = {
  id: string;
  symbol: string;
  name: string;
  image?: string;
  market_cap_rank: number | null;
  usd: number;
  usd_24h_vol: number;
  usd_7d_change?: number;
  usd_24h_change?: number;
};

export const topGainersLosers = (duration: "24h" | "7d" = "7d") =>
  cgGet<{ top_gainers: TopGainerLoserRow[]; top_losers: TopGainerLoserRow[] }>("/coins/top_gainers_losers", {
    params: { vs_currency: "usd", duration, top_coins: 1000 },
  });

export type MegafilterPoolAttrs = {
  address: string;
  name: string;
  reserve_in_usd: string | null;
  volume_usd?: { h24?: string } | null;
  price_change_percentage?: { h24?: string } | null;
  transactions?: { h24?: { buys?: number; sells?: number; buyers?: number; sellers?: number } } | null;
};

/** Analyst-exclusive onchain pool megafilter (CONFIRMED in SPEC Section 7). */
export const onchainPoolsMegafilter = (opts: { minReserveUsd?: number; minVolume24hUsd?: number } = {}) =>
  cgGet<{ data: { id: string; attributes: MegafilterPoolAttrs }[] }>("/onchain/pools/megafilter", {
    params: {
      networks: "solana",
      sort: "h24_volume_usd_desc",
      reserve_in_usd_min: opts.minReserveUsd ?? 250_000,
      h24_volume_usd_min: opts.minVolume24hUsd ?? 50_000,
      page: 1,
    },
    ttlSeconds: 15 * 60,
  });

