import {
  marketsByIds,
  onchainTokenInfo,
  onchainTokenTopHolders,
  type OnchainTokenInfoAttrs,
  type OnchainTopHoldersAttrs,
} from "../coingecko/endpoints";
import { SourceLog, type SourceSummary } from "../coingecko/sources";
import type { Sector } from "../config";
import type { RotationResult } from "../rotation/build";
import type { UniverseToken } from "../universe/build";
import { mapPool } from "../util";
import { buildSecuritySummary, type SecuritySummary } from "./comparison";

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
  disclaimer: "Research only, not financial advice.";
};

export type SpotlightsResult = {
  generatedAt: string;
  date: string;
  leadingSectors: Sector[];
  spotlights: SpotlightItem[];
  sources: SourceSummary[];
};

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

  const chosen = pickDailySpotlightCandidates(
    opts.universeTokens,
    perf7dById,
    leadingSectors,
    new Set(opts.excludeIds ?? []),
  );

  say(`Enriching ${chosen.length} daily spotlight(s) from [${leadingSectors.join(", ")}] with holder & security checks...`);
  const mkt = chosen.length
    ? await marketsByIds(
        chosen.map((c) => c.id),
        15 * 60,
      )
    : null;
  if (mkt) sources.add(mkt.source);
  const mktById = new Map((mkt?.data ?? []).map((m) => [m.id, m]));

  const spotlights = await mapPool(chosen, 2, async (tok, idx): Promise<SpotlightItem> => {
    let infoAttrs: OnchainTokenInfoAttrs | null = null;
    let holderAttrs: OnchainTopHoldersAttrs | null = null;

    try {
      const inf = await onchainTokenInfo(tok.address);
      sources.add(inf.source);
      infoAttrs = inf.data.data.attributes;
    } catch {
      // non-fatal
    }
    try {
      const h = await onchainTokenTopHolders(tok.address);
      sources.add(h.source);
      holderAttrs = h.data.data.attributes;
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
      disclaimer: "Research only, not financial advice.",
    };
  });

  return {
    generatedAt: now.toISOString(),
    date,
    leadingSectors,
    spotlights,
    sources: [...opts.rotation.sources, ...sources.summary()],
  };
}
