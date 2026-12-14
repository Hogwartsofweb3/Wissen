import {
  coinListWithPlatforms,
  marketChart,
  marketsByIds,
  onchainTokenInfo,
  onchainTokenPools,
  onchainTokensMulti,
  onchainTokenTopHolders,
} from "../coingecko/endpoints";
import { SourceLog, type SourceSummary } from "../coingecko/sources";
import type { SourceRef } from "../forecasts/schema";
import { buildSecuritySummary } from "../modules/comparison";
import { readShortReport, writeShortReport } from "../reports/cache";
import { nearestPoint } from "../rotation/compute";
import { poolAgeDays } from "../universe/filters";
import { num } from "../util";
import {
  evaluateInvestmentThesis,
  type AssetKind,
  type ThesisEvaluation,
  type ThesisInput,
} from "./evaluate";
import { fetchMacroHealth, fetchProtocolFundamentals, type MacroHealth, type ProtocolFundamentals } from "./macro";

export type CatalogAsset = {
  id: string;
  symbol: string;
  label: string;
  sector: string;
  assetKind: AssetKind;
};

/** Featured Solana protocols, coins, and tokenized stocks available on CoinGecko. */
export const THESIS_CATALOG: CatalogAsset[] = [
  { id: "collector-crypt", symbol: "CARDS", label: "Collector Crypt", sector: "RWA", assetKind: "solana-protocol" },
  { id: "jupiter-exchange-solana", symbol: "JUP", label: "Jupiter", sector: "DeFi", assetKind: "solana-protocol" },
  { id: "pump-fun", symbol: "PUMP", label: "Pump.fun", sector: "DeFi", assetKind: "solana-protocol" },
  { id: "raydium", symbol: "RAY", label: "Raydium", sector: "DeFi", assetKind: "solana-protocol" },
  { id: "jito-governance-token", symbol: "JTO", label: "Jito", sector: "DeFi", assetKind: "solana-protocol" },
  { id: "kamino", symbol: "KMNO", label: "Kamino", sector: "DeFi", assetKind: "solana-protocol" },
  { id: "orca", symbol: "ORCA", label: "Orca", sector: "DeFi", assetKind: "solana-protocol" },
  { id: "render-token", symbol: "RENDER", label: "Render", sector: "DePIN", assetKind: "solana-protocol" },
  { id: "nvidia-xstock", symbol: "NVDAX", label: "Nvidia xStock", sector: "Tokenized Stock", assetKind: "tokenized-stock" },
  { id: "sp500-xstock", symbol: "SPYX", label: "S&P 500 xStock", sector: "Tokenized Stock", assetKind: "tokenized-stock" },
  { id: "circle-xstock", symbol: "CRCLX", label: "Circle xStock", sector: "Tokenized Stock", assetKind: "tokenized-stock" },
  { id: "nasdaq-xstock", symbol: "QQQX", label: "Nasdaq xStock", sector: "Tokenized Stock", assetKind: "tokenized-stock" },
  { id: "tesla-xstock", symbol: "TSLAX", label: "Tesla xStock", sector: "Tokenized Stock", assetKind: "tokenized-stock" },
];

export type InvestmentThesisReport = {
  generatedAt: string;
  asset: {
    coinId: string;
    symbol: string;
    name: string;
    sector: string;
    assetKind: AssetKind;
    solanaAddress: string | null;
    priceUsd: number;
    marketCapUsd: number;
    change7dPct: number | null;
    change30dPct: number | null;
    change90dPct: number | null;
    solanaLiquidityUsd: number;
    isHoneypot: boolean;
  };
  macro: MacroHealth;
  fundamentals: ProtocolFundamentals | null;
  evaluation: ThesisEvaluation;
  /** Normalized 90-day Coin vs SOL price index (base = 100) for Slide 04 chart. */
  chart90d?: { date: string; assetIdx: number; solIdx: number }[];
  sources: SourceRef[];
  sourceSummary: SourceSummary[];
};

function pctReturnFromSeries(series: [number, number][], daysAgo: number): number | null {
  if (series.length < 2) return null;
  const nowPt = series[series.length - 1];
  const thenPt = nearestPoint(series, Date.now() - daysAgo * 86_400_000);
  if (!nowPt || !thenPt || thenPt[1] <= 0) return null;
  return ((nowPt[1] - thenPt[1]) / thenPt[1]) * 100;
}

/**
 * Builds a complete live 5-Pillar Investment Thesis for any Solana coin,
 * protocol, or tokenized stock using live CoinGecko + DefiLlama data.
 */
export async function buildInvestmentThesis(coinIdRaw: string): Promise<InvestmentThesisReport> {
  const coinId = coinIdRaw.trim().toLowerCase();
  if (!coinId) throw new Error("Please provide a CoinGecko coin ID.");

  const cacheKey = `thesis-report-${coinId}`;
  const cached = await readShortReport<InvestmentThesisReport>(cacheKey, 30 * 60);
  if (cached) return cached;

  const sources = new SourceLog();
  const catalogMatch = THESIS_CATALOG.find((c) => c.id === coinId);

  const [mkt, chart90, solChart90, list, macro, fundamentals] = await Promise.all([
    marketsByIds([coinId], 5 * 60),
    marketChart(coinId, 90).catch(() => null),
    marketChart("solana", 90).catch(() => null),
    coinListWithPlatforms(),
    fetchMacroHealth(),
    fetchProtocolFundamentals(coinId),
  ]);

  sources.add(mkt.source);
  sources.add(list.source);
  if (chart90) sources.add(chart90.source);
  if (solChart90) sources.add(solChart90.source);

  const row = mkt.data[0];
  if (!row) {
    throw new Error(`Coin "${coinId}" was not found on CoinGecko. Try picking one from the catalog.`);
  }

  const solAddr = list.data.find((c) => c.id === coinId)?.platforms?.solana ?? null;
  let solanaLiquidityUsd = 0;
  let solanaVolume24hUsd = 0;
  let ageDays: number | null = null;
  let infoAttrs = null;
  let holderAttrs = null;

  if (solAddr) {
    const [multiRes, poolsRes, infoRes, holdersRes] = await Promise.all([
      onchainTokensMulti([solAddr]).catch(() => null),
      onchainTokenPools(solAddr).catch(() => null),
      onchainTokenInfo(solAddr).catch(() => null),
      onchainTokenTopHolders(solAddr).catch(() => null),
    ]);
    if (multiRes?.data.data[0]) {
      sources.add(multiRes.source);
      const a = multiRes.data.data[0].attributes;
      solanaLiquidityUsd = num(a.total_reserve_in_usd);
      solanaVolume24hUsd = num(a.volume_usd?.h24);
    }
    if (poolsRes?.data.data) {
      sources.add(poolsRes.source);
      ageDays = poolAgeDays(
        poolsRes.data.data.map((p) => ({
          createdAt: p.attributes.pool_created_at,
          reserveUsd: num(p.attributes.reserve_in_usd),
        })),
        new Date(),
      );
    }
    if (infoRes?.data.data) {
      sources.add(infoRes.source);
      infoAttrs = infoRes.data.data.attributes;
    }
    if (holdersRes?.data.data) {
      sources.add(holdersRes.source);
      holderAttrs = holdersRes.data.data.attributes;
    }
  }

  const security = buildSecuritySummary(infoAttrs, holderAttrs);
  const change7dPct =
    typeof row.price_change_percentage_7d_in_currency === "number"
      ? row.price_change_percentage_7d_in_currency
      : chart90
        ? pctReturnFromSeries(chart90.data.prices, 7)
        : null;
  const change30dPct = chart90 ? pctReturnFromSeries(chart90.data.prices, 30) : null;
  const change90dPct = chart90 ? pctReturnFromSeries(chart90.data.prices, 90) : null;
  const solChange30dPct = solChart90 ? pctReturnFromSeries(solChart90.data.prices, 30) : null;
  const solChange90dPct = solChart90 ? pctReturnFromSeries(solChart90.data.prices, 90) : null;

  const assetKind: AssetKind =
    catalogMatch?.assetKind ?? (coinId.endsWith("-xstock") ? "tokenized-stock" : "solana-protocol");
  const sector = catalogMatch?.sector ?? (assetKind === "tokenized-stock" ? "Tokenized Stock" : "Solana Ecosystem");

  const input: ThesisInput = {
    coinId,
    symbol: row.symbol,
    name: row.name,
    assetKind,
    sector,
    solanaAddress: solAddr,
    priceUsd: row.current_price,
    marketCapUsd: row.market_cap,
    fdvUsd: row.fully_diluted_valuation ?? null,
    circulatingSupply: row.circulating_supply ?? null,
    maxOrTotalSupply: row.max_supply ?? row.total_supply ?? null,
    change7dPct,
    change30dPct,
    change90dPct,
    solChange30dPct,
    solChange90dPct,
    solanaLiquidityUsd,
    solanaVolume24hUsd,
    poolAgeDays: ageDays,
    security,
    macro,
    fundamentals,
  };

  const evaluation = evaluateInvestmentThesis(input);
  const summary = sources.summary();
  const flatSources: SourceRef[] = [
    ...summary.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt })),
    ...macro.sources,
    ...(fundamentals?.sources ?? []),
  ];

  // Build normalized 90d Coin vs SOL chart points (base 100 at start)
  const chart90d: { date: string; assetIdx: number; solIdx: number }[] = [];
  const aSeries = chart90?.data.prices ?? [];
  const sSeries = solChart90?.data.prices ?? [];
  if (aSeries.length >= 4 && sSeries.length >= 4) {
    const baseA = aSeries[0][1];
    const startTs = aSeries[0][0];
    const baseSolPt = nearestPoint(sSeries, startTs);
    const baseSol = baseSolPt && baseSolPt[1] > 0 ? baseSolPt[1] : sSeries[0][1];
    if (baseA > 0 && baseSol > 0) {
      const step = Math.max(1, Math.floor(aSeries.length / 26));
      for (let i = 0; i < aSeries.length; i += step) {
        const pt = aSeries[i];
        const sPt = nearestPoint(sSeries, pt[0]);
        if (!sPt) continue;
        chart90d.push({
          date: new Date(pt[0]).toISOString().slice(5, 10),
          assetIdx: Number(((pt[1] / baseA) * 100).toFixed(1)),
          solIdx: Number(((sPt[1] / baseSol) * 100).toFixed(1)),
        });
      }
      const lastA = aSeries[aSeries.length - 1];
      const lastS = nearestPoint(sSeries, lastA[0]);
      if (lastS && chart90d[chart90d.length - 1]?.date !== new Date(lastA[0]).toISOString().slice(5, 10)) {
        chart90d.push({
          date: new Date(lastA[0]).toISOString().slice(5, 10),
          assetIdx: Number(((lastA[1] / baseA) * 100).toFixed(1)),
          solIdx: Number(((lastS[1] / baseSol) * 100).toFixed(1)),
        });
      }
    }
  }

  const result: InvestmentThesisReport = {
    generatedAt: new Date().toISOString(),
    asset: {
      coinId,
      symbol: row.symbol,
      name: row.name,
      sector,
      assetKind,
      solanaAddress: solAddr,
      priceUsd: row.current_price,
      marketCapUsd: row.market_cap,
      change7dPct,
      change30dPct,
      change90dPct,
      solanaLiquidityUsd,
      isHoneypot: security.isHoneypot,
    },
    macro,
    fundamentals,
    evaluation,
    chart90d: chart90d.length >= 4 ? chart90d : undefined,
    sources: flatSources,
    sourceSummary: summary,
  };
  await writeShortReport(cacheKey, result);
  return result;
}
