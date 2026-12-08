import { cgGet } from "./client";

/** Thin typed wrappers over endpoints CONFIRMED in SPEC section 7. */

export type MarketRow = {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  market_cap: number;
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
