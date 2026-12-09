import { SECTOR_CATEGORIES, UNIVERSE, type Sector } from "../config";
import {
  allMarkets,
  coinListWithPlatforms,
  onchainTokenPools,
  onchainTokensMulti,
  type MarketRow,
} from "../coingecko/endpoints";
import { SourceLog, type SourceSummary } from "../coingecko/sources";
import { chunk, mapPool, num } from "../util";
import {
  assignSector,
  defaultThresholds,
  onchainReason,
  poolAgeDays,
  poolAgeReason,
  type ExclusionReason,
  type Thresholds,
} from "./filters";

export type UniverseToken = {
  id: string;
  symbol: string;
  name: string;
  address: string;
  sector: Sector;
  marketCapUsd: number;
  solanaLiquidityUsd: number;
  solanaVolume24hUsd: number;
  poolAgeDays: number;
};

export type UniverseResult = {
  generatedAt: string;
  thresholds: Thresholds & { minMarketCapUsd: number };
  tokens: UniverseToken[];
  /** How many tokens each stage removed, by reason. */
  excluded: Partial<Record<ExclusionReason, number>>;
  stages: { ecosystem: number; afterPrefilter: number; afterOnchain: number; final: number };
  sources: SourceSummary[];
};

type Log = (msg: string) => void;

async function categoryIdSet(category: string, log: SourceLog): Promise<Set<string>> {
  const rows = await allMarkets(category, UNIVERSE.maxPagesPerCategory, (s) => log.add(s));
  return new Set(rows.map((r) => r.id));
}

export async function buildUniverse(
  opts: { thresholds?: Thresholds; maxPages?: number; log?: Log } = {},
): Promise<UniverseResult> {
  const th = opts.thresholds ?? defaultThresholds;
  const maxPages = opts.maxPages ?? UNIVERSE.maxPagesPerCategory;
  const say = opts.log ?? (() => undefined);
  const sources = new SourceLog();
  const excluded: Partial<Record<ExclusionReason, number>> = {};
  const drop = (r: ExclusionReason) => (excluded[r] = (excluded[r] ?? 0) + 1);
  const now = new Date();

  say("Fetching Solana ecosystem tokens...");
  const eco: MarketRow[] = await allMarkets(UNIVERSE.baseCategory, maxPages, (s) => sources.add(s));
  say(`  ${eco.length} tokens in ${UNIVERSE.baseCategory}`);
  const last = eco[eco.length - 1];
  if (eco.length >= maxPages * 250 && last && last.market_cap >= UNIVERSE.minMarketCapUsd) {
    say(`  WARNING: page cap reached while tokens still above the market cap floor.`);
  }

  say("Fetching Solana addresses...");
  const list = await coinListWithPlatforms();
  sources.add(list.source);
  const solAddress = new Map<string, string>();
  for (const c of list.data) if (c.platforms?.solana) solAddress.set(c.id, c.platforms.solana);

  say("Fetching exclusion categories...");
  const excludedIds = new Set<string>();
  for (const cat of UNIVERSE.excludeCategories) {
    for (const id of await categoryIdSet(cat, sources)) excludedIds.add(id);
  }

  say("Fetching sector categories...");
  const memberships = new Map<string, Set<string>>();
  const allSectorCategories = [...new Set(Object.values(SECTOR_CATEGORIES).flat())];
  for (const cat of allSectorCategories) {
    for (const id of await categoryIdSet(cat, sources)) {
      if (!memberships.has(id)) memberships.set(id, new Set());
      memberships.get(id)!.add(cat);
    }
  }

  // Stage 1: cheap pre-filter, no onchain calls.
  type Cand = { row: MarketRow; address: string; sector: Sector };
  const cands: Cand[] = [];
  for (const row of eco) {
    const address = solAddress.get(row.id);
    if (!address) { drop("no_solana_address"); continue; }
    if (excludedIds.has(row.id)) { drop("excluded_category"); continue; }
    if (!(row.market_cap >= UNIVERSE.minMarketCapUsd)) { drop("below_market_cap_floor"); continue; }
    const sector = assignSector(memberships.get(row.id) ?? new Set());
    if (!sector) { drop("no_sector"); continue; }
    cands.push({ row, address, sector });
  }
  say(`  ${cands.length} candidates after pre-filter`);

  // Stage 2: Solana liquidity and volume, 30 addresses per call.
  say("Checking Solana liquidity and volume...");
  const onchain = new Map<string, { liquidityUsd: number; volume24hUsd: number }>();
  const poolConc = process.env.VERCEL === "1" ? 8 : 4;
  await mapPool(chunk(cands, 30), poolConc, async (group) => {
    const r = await onchainTokensMulti(group.map((c) => c.address));
    sources.add(r.source);
    for (const d of r.data.data) {
      onchain.set(d.attributes.address, {
        liquidityUsd: num(d.attributes.total_reserve_in_usd),
        volume24hUsd: num(d.attributes.volume_usd?.h24),
      });
    }
  });
  const passed: Cand[] = [];
  for (const c of cands) {
    const reason = onchainReason(onchain.get(c.address) ?? null, th);
    if (reason) drop(reason);
    else passed.push(c);
  }
  say(`  ${passed.length} pass liquidity and volume`);

  // Stage 3: pool age, only for tokens that passed stage 2.
  say("Checking pool age...");
  const tokens: UniverseToken[] = [];
  await mapPool(passed, poolConc, async (c) => {
    try {
      const r = await onchainTokenPools(c.address);
      sources.add(r.source);
      const age = poolAgeDays(
        r.data.data.map((p) => ({ createdAt: p.attributes.pool_created_at, reserveUsd: num(p.attributes.reserve_in_usd) })),
        now,
        th,
      );
      const reason = poolAgeReason(age, th);
      if (reason) { drop(reason); return; }
      const oc = onchain.get(c.address)!;
      tokens.push({
        id: c.row.id,
        symbol: c.row.symbol,
        name: c.row.name,
        address: c.address,
        sector: c.sector,
        marketCapUsd: c.row.market_cap,
        solanaLiquidityUsd: oc.liquidityUsd,
        solanaVolume24hUsd: oc.volume24hUsd,
        poolAgeDays: age!,
      });
    } catch {
      drop("no_onchain_data");
    }
  });
  tokens.sort((a, b) => b.marketCapUsd - a.marketCapUsd);
  say(`  ${tokens.length} tokens in the final universe`);

  return {
    generatedAt: now.toISOString(),
    thresholds: { ...th, minMarketCapUsd: UNIVERSE.minMarketCapUsd },
    tokens,
    excluded,
    stages: { ecosystem: eco.length, afterPrefilter: cands.length, afterOnchain: passed.length, final: tokens.length },
    sources: sources.summary(),
  };
}
