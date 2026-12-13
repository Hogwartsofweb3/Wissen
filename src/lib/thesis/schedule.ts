import fs from "node:fs/promises";
import path from "node:path";
import { marketsByIds } from "../coingecko/endpoints";
import { readShortReport, writeShortReport } from "../reports/cache";
import { buildInvestmentThesis, THESIS_CATALOG, type InvestmentThesisReport } from "./build";
import { fetchProtocolFundamentals } from "./macro";

export type RetentionCheck = {
  label: string;
  passed: boolean;
  evidence: string;
};

export type RetentionVerdict = {
  shouldRetain: boolean;
  passedCount: number;
  totalChecks: 4;
  checks: RetentionCheck[];
  summary: string;
};

export type WeeklyPickDecision = {
  generatedAt: string;
  weekKey: string;
  weekStartIso: string;
  nextRefreshIso: string;
  coinId: string;
  symbol: string;
  name: string;
  previousCoinId: string | null;
  decision: "new_pick" | "retained_high_conviction";
  rationale: string;
  retentionChecks: RetentionCheck[];
  decidedAt: string;
};

export type IsoWeekWindow = {
  weekKey: string;
  weekStartIso: string;
  weekEndIso: string;
  nextRefreshIso: string;
};

/**
 * Computes the UTC Monday-to-Sunday ISO week window for any date.
 * Weekly investment thesis refreshes every Monday at 00:00 UTC.
 */
export function getIsoWeekWindow(now: Date = new Date()): IsoWeekWindow {
  const utc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = utc.getUTCDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(utc.getTime() + diffToMonday * 86_400_000);
  const sunday = new Date(monday.getTime() + 6 * 86_400_000);
  const nextMonday = new Date(monday.getTime() + 7 * 86_400_000);

  // ISO week number (Thursday-based)
  const thursday = new Date(monday.getTime() + 3 * 86_400_000);
  const isoYear = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime() - (jan4Day - 1) * 86_400_000);
  const weekNum = Math.round((monday.getTime() - week1Monday.getTime()) / (7 * 86_400_000)) + 1;

  return {
    weekKey: `${isoYear}-W${String(weekNum).padStart(2, "0")}`,
    weekStartIso: monday.toISOString().slice(0, 10),
    weekEndIso: sunday.toISOString().slice(0, 10),
    nextRefreshIso: `${nextMonday.toISOString().slice(0, 10)}T00:00:00Z`,
  };
}

export type ConvictionCandidate = {
  coinId: string;
  symbol: string;
  name: string;
  scoreOutOf5: number;
  verdict: string;
  revenue30dUsd: number | null;
  psRatio: number | null;
  solanaLiquidityUsd: number | null;
  change7dPct: number | null;
  relativeStrengthVsSolPct: number | null;
  riskPillarStatus: "Strong" | "Mixed" | "Caution";
  isHoneypot: boolean;
};

/**
 * Strict 4-gate High-Conviction Retention Check (zero superficial analysis).
 *
 * By default, every Monday at 00:00 UTC Wissen rotates to a fresh token.
 * Last week's token can ONLY remain the featured pick for a second consecutive
 * week if it passes ALL FOUR verifiable CoinGecko + DefiLlama data gates.
 */
export function evaluateRetentionConviction(
  incumbent: ConvictionCandidate,
  bestChallengerScore: number,
): RetentionVerdict {
  const scoreLead = incumbent.scoreOutOf5 - bestChallengerScore;
  const gate1 =
    incumbent.scoreOutOf5 >= 4.2 &&
    incumbent.verdict === "Strong Fundamentals" &&
    scoreLead >= 0.25;

  const rev = incumbent.revenue30dUsd;
  const ps = incumbent.psRatio;
  const gate2 = rev !== null && rev >= 1_000_000 && ps !== null && ps > 0 && ps <= 10;

  const liq = incumbent.solanaLiquidityUsd;
  const ch7 = incumbent.change7dPct;
  const rel = incumbent.relativeStrengthVsSolPct;
  const gate3 =
    liq !== null &&
    liq >= 1_000_000 &&
    ch7 !== null &&
    ch7 >= 0 &&
    (rel === null || rel >= 0);

  const gate4 = !incumbent.isHoneypot && incumbent.riskPillarStatus !== "Caution";

  const checks: RetentionCheck[] = [
    {
      label: "Elite 5-Pillar Score & Lead",
      passed: gate1,
      evidence: `${incumbent.scoreOutOf5.toFixed(1)}/5 (${incumbent.verdict}), ${scoreLead >= 0 ? "+" : ""}${scoreLead.toFixed(2)} vs best new challenger`,
    },
    {
      label: "Verified Cash Flow & Value Multiple",
      passed: gate2,
      evidence:
        rev !== null && ps !== null
          ? `$${(rev / 1e6).toFixed(2)}M 30d revenue at ${ps.toFixed(2)}x P/S (requires >= $1M & <= 10x)`
          : "Missing confirmed DefiLlama revenue or P/S ratio",
    },
    {
      label: "Sustained Liquidity & Relative Strength",
      passed: gate3,
      evidence: `Solana Liq ${liq !== null ? `$${(liq / 1e6).toFixed(2)}M` : "n/a"} · 7d ${ch7 !== null ? `${ch7 >= 0 ? "+" : ""}${ch7.toFixed(1)}%` : "n/a"} · vs SOL ${rel !== null ? `${rel >= 0 ? "+" : ""}${rel.toFixed(1)}%` : "n/a"}`,
    },
    {
      label: "Clean Supply & Safety Check",
      passed: gate4,
      evidence: incumbent.isHoneypot
        ? "Honeypot flag detected"
        : `Risk pillar rated ${incumbent.riskPillarStatus} (requires Strong or Mixed)`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const shouldRetain = passedCount === 4;

  return {
    shouldRetain,
    passedCount,
    totalChecks: 4,
    checks,
    summary: shouldRetain
      ? `${incumbent.name} (${incumbent.symbol.toUpperCase()}) passed all 4/4 high-conviction gates and stays featured for this week.`
      : `${incumbent.name} (${incumbent.symbol.toUpperCase()}) passed ${passedCount}/4 retention gates, so Wissen rotated to a fresh weekly pick.`,
  };
}

function candidateFromReport(r: InvestmentThesisReport): ConvictionCandidate {
  const p5 = r.evaluation.pillars[4];
  return {
    coinId: r.asset.coinId,
    symbol: r.asset.symbol,
    name: r.asset.name,
    scoreOutOf5: r.evaluation.scoreOutOf5,
    verdict: r.evaluation.verdict,
    revenue30dUsd: r.fundamentals?.revenue30dUsd ?? null,
    psRatio: r.evaluation.psRatio,
    solanaLiquidityUsd: r.asset.solanaLiquidityUsd,
    change7dPct: r.asset.change7dPct,
    relativeStrengthVsSolPct: r.evaluation.relativeToSol30dPp,
    riskPillarStatus: p5?.status ?? "Mixed",
    isHoneypot: r.asset.isHoneypot,
  };
}

const STATE_PATH = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "outputs", "weekly-thesis.json");

async function readSavedDecision(): Promise<WeeklyPickDecision | null> {
  try {
    const raw = await fs.readFile(STATE_PATH, "utf8");
    return JSON.parse(raw) as WeeklyPickDecision;
  } catch {
    return null;
  }
}

async function writeSavedDecision(dec: WeeklyPickDecision): Promise<void> {
  try {
    if (process.env.VERCEL !== "1") {
      await fs.mkdir(path.dirname(STATE_PATH), { recursive: true });
      await fs.writeFile(STATE_PATH, JSON.stringify(dec, null, 2), "utf8");
    }
  } catch {
    // Non-fatal on read-only filesystems
  }
}

/**
 * Resolves the featured Investment Thesis coin for the current UTC week.
 *
 * - Locked Monday 00:00 UTC -> Sunday 23:59 UTC (numbers still refresh live).
 * - Every Monday 00:00 UTC, screens THESIS_CATALOG via live CoinGecko + DefiLlama
 *   and rotates to the strongest NEW token unless the previous week's pick clears
 *   all 4 verifiable High-Conviction Retention Gates.
 */
export async function resolveWeeklyFeaturedPick(now: Date = new Date()): Promise<WeeklyPickDecision> {
  const win = getIsoWeekWindow(now);
  const cacheKey = `weekly-thesis-decision-${win.weekKey}`;

  // 1. Check short-lived runtime cache first
  const cached = await readShortReport<WeeklyPickDecision>(cacheKey, 20 * 3600);
  if (cached && cached.weekKey === win.weekKey) return cached;

  // 2. Check persisted editorial decision for this ISO week
  const saved = await readSavedDecision();
  if (saved && saved.weekKey === win.weekKey) {
    await writeShortReport(cacheKey, saved);
    return saved;
  }

  const previousCoinId = saved?.coinId ?? "collector-crypt";

  // 3. New Monday! Fast live screen across THESIS_CATALOG (1 batch CoinGecko call + DefiLlama)
  const ids = THESIS_CATALOG.map((c) => c.id);
  const scored: { id: string; symbol: string; name: string; quickScore: number }[] = [];

  try {
    const mkt = await marketsByIds(ids, 15 * 60);
    const byId = new Map(mkt.data.map((m) => [m.id, m]));

    for (const item of THESIS_CATALOG) {
      const m = byId.get(item.id);
      if (!m || !m.market_cap) continue;
      const rev = await fetchProtocolFundamentals(item.id).catch(() => null);
      const ch7 = m.price_change_percentage_7d_in_currency ?? 0;
      const volRatio = m.market_cap > 0 ? m.total_volume / m.market_cap : 0;
      const ps = rev?.annualizedRevenueUsd && rev.annualizedRevenueUsd > 0 ? m.market_cap / rev.annualizedRevenueUsd : null;

      let quick = 2.5;
      if (rev?.revenue30dUsd && rev.revenue30dUsd >= 1_000_000) quick += 1.0;
      if (ps !== null && ps > 0 && ps <= 10) quick += 0.8;
      if (ch7 > 0) quick += 0.4;
      if (volRatio >= 0.05) quick += 0.3;

      scored.push({ id: item.id, symbol: item.symbol, name: item.label, quickScore: quick });
    }
  } catch {
    // Fallback deterministic weekly rotation if API screen fails
    const idx = Math.abs(Number(win.weekKey.split("-W")[1] ?? 1)) % THESIS_CATALOG.length;
    const fallbackItem =
      THESIS_CATALOG[idx].id === previousCoinId
        ? THESIS_CATALOG[(idx + 1) % THESIS_CATALOG.length]
        : THESIS_CATALOG[idx];
    const dec: WeeklyPickDecision = {
      generatedAt: now.toISOString(),
      weekKey: win.weekKey,
      weekStartIso: win.weekStartIso,
      nextRefreshIso: win.nextRefreshIso,
      coinId: fallbackItem.id,
      symbol: fallbackItem.symbol,
      name: fallbackItem.label,
      previousCoinId,
      decision: "new_pick",
      rationale: `Rotated for ${win.weekKey} (Monday 00:00 UTC schedule) to ${fallbackItem.label} (${fallbackItem.symbol}).`,
      retentionChecks: [],
      decidedAt: now.toISOString(),
    };
    await writeShortReport(cacheKey, dec);
    return dec;
  }

  // Pick top challenger (strictly different from last week's token)
  const challengers = scored
    .filter((s) => s.id !== previousCoinId)
    .sort((a, b) => b.quickScore - a.quickScore);

  const topChallenger = challengers[0] ?? {
    id: "jupiter-exchange-solana",
    symbol: "JUP",
    name: "Jupiter",
    quickScore: 3.5,
  };

  // Run full 5-pillar thesis on both incumbent & top challenger to test the 4-gate High-Conviction Retention rule
  const [incumbentReport, challengerReport] = await Promise.all([
    buildInvestmentThesis(previousCoinId).catch(() => null),
    buildInvestmentThesis(topChallenger.id).catch(() => null),
  ]);

  let decision: WeeklyPickDecision;

  if (incumbentReport && challengerReport) {
    const retention = evaluateRetentionConviction(
      candidateFromReport(incumbentReport),
      challengerReport.evaluation.scoreOutOf5,
    );

    if (retention.shouldRetain) {
      decision = {
        generatedAt: now.toISOString(),
        weekKey: win.weekKey,
        weekStartIso: win.weekStartIso,
        nextRefreshIso: win.nextRefreshIso,
        coinId: incumbentReport.asset.coinId,
        symbol: incumbentReport.asset.symbol,
        name: incumbentReport.asset.name,
        previousCoinId,
        decision: "retained_high_conviction",
        rationale: retention.summary,
        retentionChecks: retention.checks,
        decidedAt: now.toISOString(),
      };
    } else {
      decision = {
        generatedAt: now.toISOString(),
        weekKey: win.weekKey,
        weekStartIso: win.weekStartIso,
        nextRefreshIso: win.nextRefreshIso,
        coinId: challengerReport.asset.coinId,
        symbol: challengerReport.asset.symbol,
        name: challengerReport.asset.name,
        previousCoinId,
        decision: "new_pick",
        rationale: `${retention.summary} Selected ${challengerReport.asset.name} (${challengerReport.asset.symbol.toUpperCase()}, ${challengerReport.evaluation.scoreOutOf5.toFixed(1)}/5) for ${win.weekKey}.`,
        retentionChecks: retention.checks,
        decidedAt: now.toISOString(),
      };
    }
  } else {
    const pick = challengerReport?.asset ?? {
      coinId: topChallenger.id,
      symbol: topChallenger.symbol,
      name: topChallenger.name,
    };
    decision = {
      generatedAt: now.toISOString(),
      weekKey: win.weekKey,
      weekStartIso: win.weekStartIso,
      nextRefreshIso: win.nextRefreshIso,
      coinId: pick.coinId,
      symbol: pick.symbol,
      name: pick.name,
      previousCoinId,
      decision: "new_pick",
      rationale: `Monday 00:00 UTC rotation selected ${pick.name} (${pick.symbol.toUpperCase()}) for ${win.weekKey}.`,
      retentionChecks: [],
      decidedAt: now.toISOString(),
    };
  }

  await writeSavedDecision(decision);
  await writeShortReport(cacheKey, decision);
  return decision;
}
