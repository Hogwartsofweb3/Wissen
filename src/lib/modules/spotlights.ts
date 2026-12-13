import {
  insights,
  marketsByIds,
  news,
  onchainPoolsMegafilter,
  onchainTokenInfo,
  onchainTokenTopHolders,
  type InsightItem,
  type NewsItem,
  type OnchainTokenInfoAttrs,
  type OnchainTopHoldersAttrs,
} from "../coingecko/endpoints";
import { SourceLog, type SourceSummary } from "../coingecko/sources";
import type { Sector } from "../config";
import type { RotationResult } from "../rotation/build";
import type { UniverseToken } from "../universe/build";
import { mapPool } from "../util";
import { buildSecuritySummary, type SecuritySummary } from "./comparison";

export type SpotlightCatalysts = {
  hasAnnouncement: boolean;
  headline: string;
  bullets: string[];
  whatItIs: string;
  riskSummary: string;
  newsLinks: { title: string; url: string; sourceName: string; postedAt: string }[];
};

export type SpotlightItem = {
  slot: 1 | 2;
  date: string;
  id: string;
  symbol: string;
  name: string;
  address: string;
  sector: Sector;
  sectorDeltaPp: number;
  priceUsd: number;
  change24hPct: number | null;
  change7dPct: number;
  marketCapUsd: number;
  solanaLiquidityUsd: number;
  liquidityToMcapPct: number;
  solanaVolume24hUsd: number;
  volumeToLiquidityRatio: number;
  poolAgeDays: number;
  security: SecuritySummary;
  /** Pure code-computed framing points (zero AI invention). */
  checksPassed: string[];
  /** Live CoinGecko catalysts or honest "key things to know" when no news exists. */
  catalysts: SpotlightCatalysts;
  disclaimer: "Research only, not financial advice.";
};

export type PoolRadarItem = {
  address: string;
  name: string;
  reserveUsd: number;
  volume24hUsd: number;
  change24hPct: number | null;
  buys24h: number;
  sells24h: number;
  buyPressurePct: number | null;
};

export type SpotlightsResult = {
  generatedAt: string;
  date: string;
  leadingSectors: Sector[];
  spotlights: SpotlightItem[];
  /** Live active Solana DEX pools from CoinGecko Analyst-exclusive /onchain/pools/megafilter. */
  poolRadar?: PoolRadarItem[];
  sources: SourceSummary[];
};

function fmtUsdShort(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${Math.round(n).toLocaleString()}`;
}

function cleanDescription(raw: string | null | undefined, name: string, symbol: string, sector: Sector): string {
  if (raw) {
    const plain = raw
      .replace(/<[^>]+>/g, " ")
      .replace(/#+/g, " ")
      .replace(/[*_`]/g, "")
      .replace(/—/g, " - ")
      .replace(/\s+/g, " ")
      .trim();
    if (plain.length >= 20) {
      const firstSentence = plain.split(/(?<=[.!?])\s+/)[0] ?? plain;
      return firstSentence.length > 200 ? `${firstSentence.slice(0, 197).trimEnd()}...` : firstSentence;
    }
  }
  return `${name} (${symbol.toUpperCase()}) is a liquid Solana ${sector} token tracked in Wissen's verified universe.`;
}

/**
 * Pure builder for Spotlight Catalysts / "Key things to know" (zero AI invention).
 * Uses real CoinGecko /news and /insights when available; otherwise states clearly
 * that no project announcement explains the move and lists verifiable onchain facts.
 */
export function buildSpotlightCatalysts(opts: {
  tok: UniverseToken;
  change7dPct: number;
  change24hPct: number | null;
  marketCapUsd: number;
  security: SecuritySummary;
  description?: string | null;
  newsItems: NewsItem[];
  insightItems: InsightItem[];
}): SpotlightCatalysts {
  const { tok, change7dPct, change24hPct, marketCapUsd, security, description, newsItems, insightItems } = opts;

  const validNews = newsItems
    .filter((n) => n.title && n.url)
    .slice(0, 3)
    .map((n) => ({
      title: n.title.replace(/—/g, " - ").trim(),
      url: n.url,
      sourceName: n.source_name || "CoinGecko News",
      postedAt: n.posted_at || "",
    }));

  const validInsights = insightItems
    .filter((i) => i.title)
    .slice(0, 2)
    .map((i) => i.title.replace(/—/g, " - ").trim());

  const hasAnnouncement = validNews.length > 0 || validInsights.length > 0;
  const volToLiq = tok.solanaLiquidityUsd > 0 ? tok.solanaVolume24hUsd / tok.solanaLiquidityUsd : 0;
  const volToMcap = marketCapUsd > 0 ? (tok.solanaVolume24hUsd / marketCapUsd) * 100 : 0;

  const bullets: string[] = [];
  if (hasAnnouncement) {
    for (const ins of validInsights) {
      bullets.push(ins);
    }
    for (const item of validNews) {
      if (bullets.length >= 3) break;
      bullets.push(`${item.title} (${item.sourceName}).`);
    }
    if (bullets.length < 3) {
      bullets.push(
        `24h Solana DEX volume reached ${fmtUsdShort(tok.solanaVolume24hUsd)} against ${fmtUsdShort(tok.solanaLiquidityUsd)} in pool liquidity (${volToLiq.toFixed(2)}x turnover).`,
      );
    }
  } else {
    const sign7d = change7dPct >= 0 ? "+" : "";
    const part24h =
      change24hPct !== null ? ` (${change24hPct >= 0 ? "+" : ""}${change24hPct.toFixed(1)}% in the last 24h)` : "";
    bullets.push(`Price moved ${sign7d}${change7dPct.toFixed(1)}% over the past 7 days${part24h}.`);
    bullets.push(
      `24h Solana DEX volume is ${fmtUsdShort(tok.solanaVolume24hUsd)} on ${fmtUsdShort(tok.solanaLiquidityUsd)} in liquidity (${volToLiq.toFixed(2)}x daily turnover).`,
    );
    bullets.push(
      `Oldest meaningful Solana pool is ${Math.round(tok.poolAgeDays)} days old${
        security.top10HoldersPct !== null ? `, and top-10 wallets hold ${security.top10HoldersPct.toFixed(1)}% of supply` : ""
      }.`,
    );
  }

  const riskParts: string[] = [];
  if (security.top10HoldersPct !== null && security.top10HoldersPct >= 50) {
    riskParts.push(`top-10 wallets hold ${security.top10HoldersPct.toFixed(1)}% of supply`);
  }
  if (Math.abs(change7dPct) >= 25) {
    riskParts.push(`a sharp ${change7dPct >= 0 ? "+" : ""}${change7dPct.toFixed(1)}% 7-day move can retrace quickly`);
  }
  if (volToMcap >= 40) {
    riskParts.push(`24h Solana volume is ${volToMcap.toFixed(0)}% of market cap (high short-term churn)`);
  }
  if (security.mintAuthorityActive) riskParts.push("mint authority is still active");
  if (security.freezeAuthorityActive) riskParts.push("freeze authority is still active");
  if (tok.solanaLiquidityUsd < 500_000) {
    riskParts.push(`Solana DEX liquidity is ${fmtUsdShort(tok.solanaLiquidityUsd)} (slippage risk on large orders)`);
  }

  const riskSummary = riskParts.length
    ? `Risks: ${riskParts.join(", ")}.`
    : "Risks: standard Solana altcoin volatility; always verify liquidity depth before acting.";

  return {
    hasAnnouncement,
    headline: hasAnnouncement
      ? "Key catalysts driving the move:"
      : "No project announcement explains the move, so here are the key things to know:",
    bullets: bullets.slice(0, 3),
    whatItIs: cleanDescription(description, tok.name, tok.symbol, tok.sector),
    riskSummary,
    newsLinks: validNews,
  };
}

/**
 * Deterministic daily spotlight picker (SPEC Section 3.4).
 *
 * Selects 2 tokens from the top non-thin leading sectors (one from #1 leader,
 * one from #2 leader when available), preferring liquid tokens with the
 * strongest 7-day relative performance inside each leading sector.
 */
export function pickDailySpotlightCandidates(
  tokens: UniverseToken[],
  perf7dById: Map<string, number>,
  leadingSectors: Sector[],
  excludeIds: Set<string> = new Set(),
): UniverseToken[] {
  const picked: UniverseToken[] = [];
  const used = new Set<string>(excludeIds);

  for (const sector of leadingSectors) {
    if (picked.length >= 2) break;
    const pool = tokens
      .filter((t) => t.sector === sector && !used.has(t.id))
      .sort((a, b) => {
        const pa = perf7dById.get(a.id) ?? -999;
        const pb = perf7dById.get(b.id) ?? -999;
        if (pb !== pa) return pb - pa;
        return b.solanaLiquidityUsd - a.solanaLiquidityUsd;
      });
    if (pool.length) {
      picked.push(pool[0]);
      used.add(pool[0].id);
    }
  }

  // Fallback: fill second slot from #1 leading sector if only 1 sector had candidates
  if (picked.length < 2 && leadingSectors.length) {
    const fallback = tokens
      .filter((t) => t.sector === leadingSectors[0] && !used.has(t.id))
      .sort((a, b) => (perf7dById.get(b.id) ?? -999) - (perf7dById.get(a.id) ?? -999));
    if (fallback.length) picked.push(fallback[0]);
  }

  return picked.slice(0, 2);
}

/**
 * Builds today's 2 Daily Altcoin Spotlights with full onchain liquidity,
 * holder distribution, and mint/freeze/honeypot security checks.
 */
export async function buildDailySpotlights(opts: {
  rotation: RotationResult;
  universeTokens: UniverseToken[];
  excludeIds?: string[];
  log?: (msg: string) => void;
}): Promise<SpotlightsResult> {
  const say = opts.log ?? (() => undefined);
  const sources = new SourceLog();
  const now = new Date();
  const date = now.toISOString().slice(0, 10);

  const leadingSectors = opts.rotation.report.sectors
    .filter((s) => !s.thin && s.tokenCount > 0)
    .slice(0, 2)
    .map((s) => s.sector);

  const perf7dById = new Map<string, number>();
  for (const t of opts.rotation.tokens) {
    if (t.price7d > 0) perf7dById.set(t.id, (t.priceNow / t.price7d - 1) * 100);
  }

  const exclude = new Set(opts.excludeIds ?? []);
  const infoByAddress = new Map<string, OnchainTokenInfoAttrs | null>();

  async function getInfo(address: string): Promise<OnchainTokenInfoAttrs | null> {
    if (infoByAddress.has(address)) return infoByAddress.get(address) ?? null;
    try {
      const inf = await onchainTokenInfo(address);
      sources.add(inf.source);
      infoByAddress.set(address, inf.data.data.attributes);
      return inf.data.data.attributes;
    } catch {
      infoByAddress.set(address, null);
      return null;
    }
  }

  // Pick up to 2 clean (non-honeypot) spotlights across leading sectors.
  const chosen: UniverseToken[] = [];
  const used = new Set<string>(exclude);

  async function pickCleanFromSector(sector: Sector): Promise<UniverseToken | null> {
    const candidates = opts.universeTokens
      .filter((t) => t.sector === sector && !used.has(t.id))
      .sort((a, b) => {
        const pa = perf7dById.get(a.id) ?? -999;
        const pb = perf7dById.get(b.id) ?? -999;
        if (pb !== pa) return pb - pa;
        return b.solanaLiquidityUsd - a.solanaLiquidityUsd;
      })
      .slice(0, 5);

    for (const cand of candidates) {
      const inf = await getInfo(cand.address);
      if (inf?.is_honeypot === true) {
        say(`Skipping ${cand.symbol.toUpperCase()} (honeypot flag)`);
        used.add(cand.id);
        continue;
      }
      return cand;
    }
    return null;
  }

  for (const sector of leadingSectors) {
    if (chosen.length >= 2) break;
    const hit = await pickCleanFromSector(sector);
    if (hit) {
      chosen.push(hit);
      used.add(hit.id);
    }
  }
  if (chosen.length < 2 && leadingSectors.length) {
    const fallback = await pickCleanFromSector(leadingSectors[0]);
    if (fallback) {
      chosen.push(fallback);
      used.add(fallback.id);
    }
  }

  say(`Enriching ${chosen.length} daily spotlight(s) from [${leadingSectors.join(", ")}] with holders, news & catalysts...`);
  const mkt = chosen.length
    ? await marketsByIds(
        chosen.map((c) => c.id),
        15 * 60,
      )
    : null;
  if (mkt) sources.add(mkt.source);
  const mktById = new Map((mkt?.data ?? []).map((m) => [m.id, m]));

  const spotlights = await mapPool(chosen, 2, async (tok, idx): Promise<SpotlightItem> => {
    const infoAttrs = await getInfo(tok.address);
    let holderAttrs: OnchainTopHoldersAttrs | null = null;
    let newsItems: NewsItem[] = [];
    let insightItems: InsightItem[] = [];

    try {
      const h = await onchainTokenTopHolders(tok.address);
      sources.add(h.source);
      holderAttrs = h.data.data.attributes;
    } catch {
      // non-fatal
    }
    try {
      const n = await news(tok.id);
      sources.add(n.source);
      newsItems = Array.isArray(n.data) ? n.data : [];
    } catch {
      // non-fatal
    }
    try {
      const ins = await insights(tok.id);
      sources.add(ins.source);
      insightItems = Array.isArray(ins.data) ? ins.data : [];
    } catch {
      // non-fatal
    }

    const m = mktById.get(tok.id);
    const secRow = opts.rotation.report.sectors.find((s) => s.sector === tok.sector);
    const mcap = m?.market_cap || tok.marketCapUsd;
    const priceUsd = m?.current_price ?? 0;
    const change7d =
      typeof m?.price_change_percentage_7d_in_currency === "number"
        ? m.price_change_percentage_7d_in_currency
        : (perf7dById.get(tok.id) ?? 0);
    const change24h =
      typeof m?.price_change_percentage_24h_in_currency === "number"
        ? m.price_change_percentage_24h_in_currency
        : null;

    const security = buildSecuritySummary(infoAttrs, holderAttrs);
    const checksPassed: string[] = [
      `Solana DEX liquidity $${Math.round(tok.solanaLiquidityUsd).toLocaleString()}`,
      `24h Solana volume $${Math.round(tok.solanaVolume24hUsd).toLocaleString()}`,
      `Oldest meaningful pool ${Math.round(tok.poolAgeDays)} days old`,
    ];
    if (!security.isHoneypot) checksPassed.push("Not flagged as honeypot");
    if (!security.mintAuthorityActive) checksPassed.push("Mint authority renounced/inactive");
    if (!security.freezeAuthorityActive) checksPassed.push("Freeze authority inactive");

    const catalysts = buildSpotlightCatalysts({
      tok,
      change7dPct: change7d,
      change24hPct: change24h,
      marketCapUsd: mcap,
      security,
      description: infoAttrs?.description,
      newsItems,
      insightItems,
    });

    return {
      slot: (idx + 1) as 1 | 2,
      date,
      id: tok.id,
      symbol: tok.symbol,
      name: tok.name,
      address: tok.address,
      sector: tok.sector,
      sectorDeltaPp: secRow?.deltaPp ?? 0,
      priceUsd,
      change24hPct: change24h,
      change7dPct: change7d,
      marketCapUsd: mcap,
      solanaLiquidityUsd: tok.solanaLiquidityUsd,
      liquidityToMcapPct: mcap > 0 ? (tok.solanaLiquidityUsd / mcap) * 100 : 0,
      solanaVolume24hUsd: tok.solanaVolume24hUsd,
      volumeToLiquidityRatio: tok.solanaLiquidityUsd > 0 ? tok.solanaVolume24hUsd / tok.solanaLiquidityUsd : 0,
      poolAgeDays: tok.poolAgeDays,
      security,
      checksPassed,
      catalysts,
      disclaimer: "Research only, not financial advice.",
    };
  });

  // Pull top 6 liquid Solana DEX pools from CoinGecko's Analyst-exclusive /onchain/pools/megafilter
  let poolRadar: PoolRadarItem[] = [];
  try {
    const mf = await onchainPoolsMegafilter({ minReserveUsd: 250_000, minVolume24hUsd: 50_000 });
    sources.add(mf.source);
    poolRadar = (mf.data.data ?? [])
      .slice(0, 6)
      .map((entry) => {
        const a = entry.attributes;
        const buys = Number(a.transactions?.h24?.buys ?? 0);
        const sells = Number(a.transactions?.h24?.sells ?? 0);
        const totalTx = buys + sells;
        const ch24 = a.price_change_percentage?.h24 !== undefined ? Number(a.price_change_percentage.h24) : null;
        return {
          address: a.address,
          name: a.name,
          reserveUsd: Number(a.reserve_in_usd ?? 0),
          volume24hUsd: Number(a.volume_usd?.h24 ?? 0),
          change24hPct: ch24 !== null && Number.isFinite(ch24) ? ch24 : null,
          buys24h: buys,
          sells24h: sells,
          buyPressurePct: totalTx > 0 ? (buys / totalTx) * 100 : null,
        };
      })
      .filter((p) => p.reserveUsd > 0 && p.volume24hUsd > 0);
  } catch {
    // non-fatal
  }

  return {
    generatedAt: now.toISOString(),
    date,
    leadingSectors,
    spotlights,
    poolRadar: poolRadar.length ? poolRadar : undefined,
    sources: [...opts.rotation.sources, ...sources.summary()],
  };
}
