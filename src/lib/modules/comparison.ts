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
import { mapPool, num } from "../util";

export type SecuritySummary = {
  gtScore: number | null;
  gtVerified: boolean;
  holderCount: number | null;
  top10HoldersPct: number | null;
  mintAuthorityActive: boolean;
  freezeAuthorityActive: boolean;
  isHoneypot: boolean;
  riskFlags: string[];
};

export type ProtocolComparisonRow = {
  rank: number;
  id: string;
  symbol: string;
  name: string;
  address: string;
  sector: Sector;
  priceUsd: number;
  change24hPct: number | null;
  change7dPct: number;
  marketCapUsd: number;
  shareOfSectorPct: number;
  solanaLiquidityUsd: number;
  liquidityToMcapPct: number;
  solanaVolume24hUsd: number;
  poolAgeDays: number;
  security: SecuritySummary;
};

export type ProtocolComparisonResult = {
  generatedAt: string;
  winningSector: Sector;
  sectorDeltaPp: number;
  sectorMcapUsd: number;
  protocols: ProtocolComparisonRow[];
  sources: SourceSummary[];
};

/** Pure helper: summarizes onchain security & holder concentration flags from CoinGecko responses. */
export function buildSecuritySummary(
  info: OnchainTokenInfoAttrs | null,
  holders: OnchainTopHoldersAttrs | null,
): SecuritySummary {
  const mintActive = Boolean(info?.mint_authority && info.mint_authority.toLowerCase() !== "no");
  const freezeActive = Boolean(info?.freeze_authority && info.freeze_authority.toLowerCase() !== "no");
  const isHoneypot = Boolean(info?.is_honeypot);
  const gtScore = typeof info?.gt_score === "number" ? info.gt_score : null;
  const gtVerified = Boolean(info?.gt_verified);
  const holderCount = typeof info?.holders?.count === "number" ? info.holders.count : null;

  let top10HoldersPct: number | null = null;
  if (holders?.holders?.length) {
    const sum = holders.holders.slice(0, 10).reduce((acc, h) => acc + num(h.percentage), 0);
    if (sum > 0) top10HoldersPct = Number(sum.toFixed(2));
  } else if (info?.holders?.distribution_percentage?.top_10) {
    const v = num(info.holders.distribution_percentage.top_10);
    if (v > 0) top10HoldersPct = Number(v.toFixed(2));
  }

  const riskFlags: string[] = [];
  if (isHoneypot) riskFlags.push("Honeypot flagged");
  if (mintActive) riskFlags.push("Mint authority active");
  if (freezeActive) riskFlags.push("Freeze authority active");
  if (top10HoldersPct !== null && top10HoldersPct >= 50) {
    riskFlags.push(`High holder concentration (top 10 hold ${top10HoldersPct.toFixed(1)}%)`);
  }
  if (gtScore !== null && gtScore < 55) {
    riskFlags.push(`Lower GT score (${gtScore.toFixed(1)}/100)`);
  }
  if (!riskFlags.length) riskFlags.push("No critical onchain authority flags detected");

  return {
    gtScore,
    gtVerified,
    holderCount,
    top10HoldersPct,
    mintAuthorityActive: mintActive,
    freezeAuthorityActive: freezeActive,
    isHoneypot,
    riskFlags,
  };
}

/** Pure selector: picks the top N tokens by market cap inside a target sector. */
export function selectTopSectorTokens<T extends { sector: Sector; mcapNow: number }>(
  tokens: T[],
  sector: Sector,
  limit = 3,
): T[] {
  return [...tokens]
    .filter((t) => t.sector === sector)
    .sort((a, b) => b.mcapNow - a.mcapNow)
    .slice(0, limit);
}

/**
 * Compares the top 3 protocols inside the winning sector (SPEC Section 3.2).
 */
export async function buildProtocolComparison(opts: {
  rotation: RotationResult;
  universeTokens?: UniverseToken[];
  limit?: number;
  log?: (msg: string) => void;
}): Promise<ProtocolComparisonResult> {
  const say = opts.log ?? (() => undefined);
  const sources = new SourceLog();
  const winningSector = opts.rotation.report.leader ?? opts.rotation.report.sectors[0].sector;
  const sectorRow = opts.rotation.report.sectors.find((s) => s.sector === winningSector)!;

  const topTokens = selectTopSectorTokens(opts.rotation.tokens, winningSector, opts.limit ?? 3);
  const uniById = new Map((opts.universeTokens ?? []).map((u) => [u.id, u]));

  say(`Comparing top ${topTokens.length} protocols in winning sector ${winningSector}...`);
  const mkt = await marketsByIds(
    topTokens.map((t) => t.id),
    15 * 60,
  );
  sources.add(mkt.source);
  const mktById = new Map(mkt.data.map((m) => [m.id, m]));

  const protocols = await mapPool(topTokens, 3, async (tok, idx): Promise<ProtocolComparisonRow> => {
    const uni = uniById.get(tok.id);
    const m = mktById.get(tok.id);
    let infoAttrs: OnchainTokenInfoAttrs | null = null;
    let holderAttrs: OnchainTopHoldersAttrs | null = null;

    if (uni?.address) {
      try {
        const inf = await onchainTokenInfo(uni.address);
        sources.add(inf.source);
        infoAttrs = inf.data.data.attributes;
      } catch {
        // non-fatal if onchain info unavailable for a token
      }
      try {
        const h = await onchainTokenTopHolders(uni.address);
        sources.add(h.source);
        holderAttrs = h.data.data.attributes;
      } catch {
        // non-fatal
      }
    }

    const liq = uni?.solanaLiquidityUsd ?? 0;
    const mcap = m?.market_cap || tok.mcapNow;
    const change7d =
      typeof m?.price_change_percentage_7d_in_currency === "number"
        ? m.price_change_percentage_7d_in_currency
        : tok.price7d > 0
          ? (tok.priceNow / tok.price7d - 1) * 100
          : 0;

    return {
      rank: idx + 1,
      id: tok.id,
      symbol: tok.symbol,
      name: uni?.name ?? m?.name ?? tok.symbol.toUpperCase(),
      address: uni?.address ?? "",
      sector: winningSector,
      priceUsd: m?.current_price ?? tok.priceNow,
      change24hPct: typeof m?.price_change_percentage_24h_in_currency === "number" ? m.price_change_percentage_24h_in_currency : null,
      change7dPct: change7d,
      marketCapUsd: mcap,
      shareOfSectorPct: sectorRow.mcapNowUsd > 0 ? (tok.mcapNow / sectorRow.mcapNowUsd) * 100 : 0,
      solanaLiquidityUsd: liq,
      liquidityToMcapPct: mcap > 0 ? (liq / mcap) * 100 : 0,
      solanaVolume24hUsd: uni?.solanaVolume24hUsd ?? 0,
      poolAgeDays: uni?.poolAgeDays ?? 0,
      security: buildSecuritySummary(infoAttrs, holderAttrs),
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    winningSector,
    sectorDeltaPp: sectorRow.deltaPp,
    sectorMcapUsd: sectorRow.mcapNowUsd,
    protocols,
    sources: [...opts.rotation.sources, ...sources.summary()],
  };
}
