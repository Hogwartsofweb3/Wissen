import { marketsByCategory } from "../coingecko/endpoints";
import type { SourceRef } from "../forecasts/schema";

/**
 * Pillar 1 (Big Picture) + Protocol Revenue/Fees from DefiLlama's free public API
 * paired with CoinGecko's live stablecoin markets.
 *
 * All fetches are short-lived in-memory cached (< 30 min) and fail gracefully
 * so a single upstream hiccup never breaks the Investment Thesis page.
 */

export type MacroHealth = {
  fetchedAt: string;
  globalStablecoinMcapUsd: number | null;
  solanaTvlUsd: number | null;
  solanaStablecoinMcapUsd: number | null;
  solanaAppRevenue24hUsd: number | null;
  solanaAppRevenue30dUsd: number | null;
  solanaDexVolume24hUsd: number | null;
  solanaDexVolume30dUsd: number | null;
  sources: SourceRef[];
};

export type ProtocolFundamentals = {
  protocolName: string;
  slug: string;
  fees24hUsd: number | null;
  fees30dUsd: number | null;
  revenue24hUsd: number | null;
  revenue30dUsd: number | null;
  annualizedRevenueUsd: number | null;
  sources: SourceRef[];
};

type CachedVal<T> = { at: number; data: T };
const TTL_MS = 20 * 60 * 1000;

let macroCache: CachedVal<MacroHealth> | null = null;
let solFeesCache: CachedVal<{
  fetchedAt: string;
  revBySlug: Map<string, { name: string; slug: string; total24h: number | null; total30d: number | null }>;
  feesBySlug: Map<string, { name: string; slug: string; total24h: number | null; total30d: number | null }>;
  totalRev24h: number | null;
  totalRev30d: number | null;
}> | null = null;

async function fetchJsonSafe<T>(url: string, timeoutMs = 15_000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function getSolanaFeesAndRevenue() {
  if (solFeesCache && Date.now() - solFeesCache.at < TTL_MS) return solFeesCache.data;

  const revUrl =
    "https://api.llama.fi/overview/fees/solana?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=dailyRevenue";
  const feesUrl =
    "https://api.llama.fi/overview/fees/solana?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=dailyFees";

  type LlamaOverview = {
    total24h?: number;
    total30d?: number;
    protocols?: { name: string; slug: string; total24h?: number | null; total30d?: number | null }[];
  };

  const [rev, fees] = await Promise.all([
    fetchJsonSafe<LlamaOverview>(revUrl),
    fetchJsonSafe<LlamaOverview>(feesUrl),
  ]);

  const revBySlug = new Map<string, { name: string; slug: string; total24h: number | null; total30d: number | null }>();
  for (const p of rev?.protocols ?? []) {
    revBySlug.set(p.slug.toLowerCase(), {
      name: p.name,
      slug: p.slug,
      total24h: typeof p.total24h === "number" ? p.total24h : null,
      total30d: typeof p.total30d === "number" ? p.total30d : null,
    });
  }

  const feesBySlug = new Map<string, { name: string; slug: string; total24h: number | null; total30d: number | null }>();
  for (const p of fees?.protocols ?? []) {
    feesBySlug.set(p.slug.toLowerCase(), {
      name: p.name,
      slug: p.slug,
      total24h: typeof p.total24h === "number" ? p.total24h : null,
      total30d: typeof p.total30d === "number" ? p.total30d : null,
    });
  }

  const data = {
    fetchedAt: new Date().toISOString(),
    revBySlug,
    feesBySlug,
    totalRev24h: typeof rev?.total24h === "number" ? rev.total24h : null,
    totalRev30d: typeof rev?.total30d === "number" ? rev.total30d : null,
  };
  solFeesCache = { at: Date.now(), data };
  return data;
}

/** Maps CoinGecko coin IDs to their DefiLlama Solana revenue/fees slugs. */
const COINGECKO_TO_LLAMA_SLUGS: Record<string, string[]> = {
  "collector-crypt": ["collector-crypt"],
  "pump-fun": ["pump.fun", "pumpswap"],
  "jupiter-exchange-solana": ["jupiter-perpetual-exchange", "jupiter-aggregator", "jupiter-staked-sol"],
  raydium: ["raydium", "raydium-amm", "raydium-clmm"],
  "jito-governance-token": ["jito", "jito-dao"],
  kamino: ["kamino-lend", "kamino-liquidity"],
  orca: ["orca"],
  "drift-protocol": ["drift-trade", "drift"],
  meteora: ["meteora", "meteora-dlmm"],
};

export async function fetchMacroHealth(): Promise<MacroHealth> {
  if (macroCache && Date.now() - macroCache.at < TTL_MS) return macroCache.data;

  const sources: SourceRef[] = [];
  const now = new Date().toISOString();

  const [stableMarkets, chains, stableChains, dexOverview, feesRev] = await Promise.all([
    marketsByCategory("stablecoins", 1).catch(() => null),
    fetchJsonSafe<{ name: string; tvl?: number }[]>("https://api.llama.fi/v2/chains"),
    fetchJsonSafe<{ name: string; totalCirculatingUSD?: { peggedUSD?: number } }[]>(
      "https://stablecoins.llama.fi/stablecoinchains",
    ),
    fetchJsonSafe<{ total24h?: number; total30d?: number }>(
      "https://api.llama.fi/overview/dexs/solana?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true",
    ),
    getSolanaFeesAndRevenue(),
  ]);

  let globalStablecoinMcapUsd: number | null = null;
  if (stableMarkets?.data?.length) {
    globalStablecoinMcapUsd = stableMarkets.data.reduce((sum, r) => sum + (r.market_cap || 0), 0);
    sources.push({ endpoint: stableMarkets.source.endpoint, fetchedAt: stableMarkets.source.fetchedAt });
  }

  const solChain = chains?.find((c) => c.name === "Solana");
  const solanaTvlUsd = typeof solChain?.tvl === "number" ? solChain.tvl : null;
  if (solanaTvlUsd !== null) sources.push({ endpoint: "defillama:/v2/chains (Solana TVL)", fetchedAt: now });

  const solStable = stableChains?.find((c) => c.name === "Solana");
  const solanaStablecoinMcapUsd =
    typeof solStable?.totalCirculatingUSD?.peggedUSD === "number"
      ? solStable.totalCirculatingUSD.peggedUSD
      : null;
  if (solanaStablecoinMcapUsd !== null) {
    sources.push({ endpoint: "defillama:/stablecoinchains (Solana stablecoins)", fetchedAt: now });
  }

  const solanaDexVolume24hUsd = typeof dexOverview?.total24h === "number" ? dexOverview.total24h : null;
  const solanaDexVolume30dUsd = typeof dexOverview?.total30d === "number" ? dexOverview.total30d : null;
  if (solanaDexVolume24hUsd !== null) {
    sources.push({ endpoint: "defillama:/overview/dexs/solana", fetchedAt: now });
  }

  if (feesRev.totalRev30d !== null) {
    sources.push({ endpoint: "defillama:/overview/fees/solana (dailyRevenue)", fetchedAt: feesRev.fetchedAt });
  }

  const data: MacroHealth = {
    fetchedAt: now,
    globalStablecoinMcapUsd,
    solanaTvlUsd,
    solanaStablecoinMcapUsd,
    solanaAppRevenue24hUsd: feesRev.totalRev24h,
    solanaAppRevenue30dUsd: feesRev.totalRev30d,
    solanaDexVolume24hUsd,
    solanaDexVolume30dUsd,
    sources,
  };
  macroCache = { at: Date.now(), data };
  return data;
}

export async function fetchProtocolFundamentals(coinId: string): Promise<ProtocolFundamentals | null> {
  const feesRev = await getSolanaFeesAndRevenue();
  const slugs = COINGECKO_TO_LLAMA_SLUGS[coinId] ?? [coinId];

  let rev24 = 0;
  let rev30 = 0;
  let fees24 = 0;
  let fees30 = 0;
  let matchedName = "";
  let matchedSlug = "";
  let found = false;

  for (const slug of slugs) {
    const r = feesRev.revBySlug.get(slug.toLowerCase());
    const f = feesRev.feesBySlug.get(slug.toLowerCase());
    if (r || f) {
      found = true;
      if (!matchedName) {
        matchedName = r?.name ?? f?.name ?? slug;
        matchedSlug = r?.slug ?? f?.slug ?? slug;
      }
      rev24 += r?.total24h ?? 0;
      rev30 += r?.total30d ?? 0;
      fees24 += f?.total24h ?? 0;
      fees30 += f?.total30d ?? 0;
    }
  }

  if (!found) return null;

  const annualizedRevenueUsd = rev30 > 0 ? rev30 * 12 : rev24 > 0 ? rev24 * 365 : null;
  return {
    protocolName: matchedName,
    slug: matchedSlug,
    fees24hUsd: fees24 > 0 ? fees24 : null,
    fees30dUsd: fees30 > 0 ? fees30 : null,
    revenue24hUsd: rev24 > 0 ? rev24 : null,
    revenue30dUsd: rev30 > 0 ? rev30 : null,
    annualizedRevenueUsd,
    sources: [
      { endpoint: `defillama:/overview/fees/solana (${matchedSlug})`, fetchedAt: feesRev.fetchedAt },
    ],
  };
}
