import type { SecuritySummary } from "../modules/comparison";
import type { MacroHealth, ProtocolFundamentals } from "./macro";

/**
 * Pure 5-Pillar Investment Thesis Evaluator (SPEC Rule 1 & Section 9).
 *
 * Implements the Stock-and-Flow framework:
 *   1. The Big Picture (Macro inflows: Stablecoins, TVL, Solana App Revenue)
 *   2. Stock & Flow Pairing (Money Parked vs Real Activity, never trust 1 metric)
 *   3. Real Business & Fair Price (Fees vs Revenue, P/S Ratio, 30d/90d consistency)
 *   4. Ecosystem Strength (Performance relative to SOL over 30d & 90d)
 *   5. Tokenomics & Safety Risks (Supply unlock overhang, FDV/MCap, Top-10 holders, authorities)
 *
 * Research only, never says "buy". Always outputs Bull Case, Bear Case, and Wrong-If-Below level.
 */

export type PillarStatus = "Strong" | "Mixed" | "Caution";

export type PillarAssessment = {
  number: 1 | 2 | 3 | 4 | 5;
  title: string;
  plainQuestion: string;
  status: PillarStatus;
  headline: string;
  explanation: string;
  metrics: { label: string; value: string }[];
};

export type AssetKind = "solana-protocol" | "tokenized-stock";

export type ThesisInput = {
  coinId: string;
  symbol: string;
  name: string;
  assetKind: AssetKind;
  sector: string;
  solanaAddress: string | null;
  priceUsd: number;
  marketCapUsd: number;
  fdvUsd: number | null;
  circulatingSupply: number | null;
  maxOrTotalSupply: number | null;
  change7dPct: number | null;
  change30dPct: number | null;
  change90dPct: number | null;
  solChange30dPct: number | null;
  solChange90dPct: number | null;
  solanaLiquidityUsd: number;
  solanaVolume24hUsd: number;
  poolAgeDays: number | null;
  security: SecuritySummary;
  macro: MacroHealth;
  fundamentals: ProtocolFundamentals | null;
};

export type ThesisVerdict = "Strong Fundamentals" | "Watchlist (Mixed Signals)" | "High Risk (Caution)";

export type ThesisEvaluation = {
  verdict: ThesisVerdict;
  scoreOutOf5: number;
  pillars: PillarAssessment[];
  psRatio: number | null;
  circulatingPct: number | null;
  fdvToMcap: number | null;
  volToLiqRatio: number | null;
  relativeToSol30dPp: number | null;
  bullCase: string;
  bearCase: string;
  invalidationPriceUsd: number;
  targetReferencePriceUsd: number;
  disclaimer: "Research only, not financial advice. Wissen never says 'buy'.";
};

const fmtUsd = (n: number | null) => {
  if (n === null || !Number.isFinite(n)) return "n/a";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${Math.round(n).toLocaleString()}`;
};

const fmtPct = (n: number | null) =>
  n === null || !Number.isFinite(n) ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;

export function evaluateInvestmentThesis(input: ThesisInput): ThesisEvaluation {
  const { macro, fundamentals, security } = input;

  // --- Pillar 1: Big Picture (Is fresh money entering crypto & Solana?) ---
  const hasStrongSolanaEconomy =
    (macro.solanaAppRevenue30dUsd ?? 0) >= 20_000_000 ||
    (macro.solanaTvlUsd ?? 0) >= 3_000_000_000 ||
    (macro.globalStablecoinMcapUsd ?? 0) >= 150_000_000_000;
  const p1Status: PillarStatus = hasStrongSolanaEconomy ? "Strong" : "Mixed";
  const pillar1: PillarAssessment = {
    number: 1,
    title: "The Big Picture (Fresh Cash)",
    plainQuestion: "Is real money sitting in crypto and Solana right now?",
    status: p1Status,
    headline:
      p1Status === "Strong"
        ? "Healthy Solana capital base and active app revenue"
        : "Macro data partially available; watch capital inflows",
    explanation:
      "Before looking at any single coin, check whether fresh cash is entering the market. Stablecoins act like cash on-chain, while Solana App Revenue shows whether people are actively spending money on apps.",
    metrics: [
      { label: "Global Stablecoins", value: fmtUsd(macro.globalStablecoinMcapUsd) },
      { label: "Solana Stablecoins", value: fmtUsd(macro.solanaStablecoinMcapUsd) },
      { label: "Solana TVL", value: fmtUsd(macro.solanaTvlUsd) },
      { label: "Solana App Revenue (30d)", value: fmtUsd(macro.solanaAppRevenue30dUsd) },
    ],
  };

  // --- Pillar 2: Stock & Flow Pairing (Money Parked vs Real Activity) ---
  const volToLiqRatio =
    input.solanaLiquidityUsd > 0 ? input.solanaVolume24hUsd / input.solanaLiquidityUsd : null;
  const goodLiquidity = input.solanaLiquidityUsd >= 250_000;
  const goodActivity = input.solanaVolume24hUsd >= 50_000;
  const suspiciousSpike = volToLiqRatio !== null && volToLiqRatio > 15;
  const p2Status: PillarStatus =
    goodLiquidity && goodActivity && !suspiciousSpike
      ? "Strong"
      : goodLiquidity || goodActivity
        ? "Mixed"
        : "Caution";

  const pillar2: PillarAssessment = {
    number: 2,
    title: "Money Parked vs Real Activity (Stock & Flow)",
    plainQuestion: "Are real users trading this, or is volume thin or artificially spiked?",
    status: p2Status,
    headline: suspiciousSpike
      ? "Very high volume vs liquidity ratio; verify activity is organic"
      : p2Status === "Strong"
        ? "Balanced Solana DEX liquidity paired with steady trading flow"
        : "Thin Solana DEX liquidity or low daily activity",
    explanation:
      "Never judge a coin by one number alone. Volume can be faked and deposits can sit idle. Pairing parked Solana liquidity (Stock) with daily trading volume (Flow) shows genuine demand.",
    metrics: [
      { label: "Solana Liquidity (Stock)", value: fmtUsd(input.solanaLiquidityUsd) },
      { label: "24h Solana Volume (Flow)", value: fmtUsd(input.solanaVolume24hUsd) },
      { label: "Vol / Liquidity Ratio", value: volToLiqRatio !== null ? `${volToLiqRatio.toFixed(2)}x` : "n/a" },
      { label: "Oldest Pool Age", value: input.poolAgeDays !== null ? `${Math.round(input.poolAgeDays)} days` : "n/a" },
    ],
  };

  // --- Pillar 3: Real Business & Fair Price (Fees, Revenue, P/S & Multi-Month Trend) ---
  const annRev = fundamentals?.annualizedRevenueUsd ?? null;
  const psRatio =
    annRev && annRev > 0 && input.marketCapUsd > 0 ? input.marketCapUsd / annRev : null;
  const steadyMultiMonth =
    (input.change30dPct ?? -999) > 0 && (input.change90dPct ?? -999) > 0;
  const underFivePs = psRatio !== null && psRatio < 5;

  let p3Status: PillarStatus = "Mixed";
  let p3Headline = "Track multi-month trend rather than a single week";
  if (input.assetKind === "tokenized-stock") {
    p3Status = (input.change90dPct ?? -100) >= -5 ? "Strong" : "Mixed";
    p3Headline =
      p3Status === "Strong"
        ? "Tokenized stock holding steady over the 90-day window"
        : "Tokenized stock has pulled back over the past 90 days";
  } else if (underFivePs) {
    p3Status = "Strong";
    p3Headline = `Cash-flowing protocol trading at ${psRatio.toFixed(2)}x Price-to-Sales (under 5x benchmark)`;
  } else if (annRev && annRev > 0 && psRatio !== null && psRatio <= 20) {
    p3Status = steadyMultiMonth ? "Strong" : "Mixed";
    p3Headline = `Real protocol revenue (${fmtUsd(annRev)}/yr) at ${psRatio.toFixed(1)}x Price-to-Sales`;
  } else if (steadyMultiMonth) {
    p3Status = "Mixed";
    p3Headline = "Consistent 30-day and 90-day price strength; no tracked protocol revenue feed";
  } else if ((input.change30dPct ?? 0) < -25 && (input.change90dPct ?? 0) < -25) {
    p3Status = "Caution";
    p3Headline = "Multi-month downtrend across 30-day and 90-day windows";
  }

  const pillar3: PillarAssessment = {
    number: 3,
    title: "Real Business & Fair Price",
    plainQuestion: "Does this project make real money, and is growth steady over months?",
    status: p3Status,
    headline: p3Headline,
    explanation:
      "In crypto, 1 month is like 1 quarter in traditional stocks. A protocol earning real fees with a Price-to-Sales (P/S) ratio under 5 and steady multi-month growth beats a random 1-week hype spike.",
    metrics: [
      { label: "30d Protocol Revenue", value: fmtUsd(fundamentals?.revenue30dUsd ?? null) },
      { label: "Annualized Revenue", value: fmtUsd(annRev) },
      { label: "Price / Sales (P/S)", value: psRatio !== null ? `${psRatio.toFixed(2)}x` : "n/a" },
      { label: "30d / 90d Price Trend", value: `${fmtPct(input.change30dPct)} / ${fmtPct(input.change90dPct)}` },
    ],
  };

  // --- Pillar 4: Relative Strength vs Solana ---
  const relativeToSol30dPp =
    input.change30dPct !== null && input.solChange30dPct !== null
      ? input.change30dPct - input.solChange30dPct
      : null;
  const relativeToSol90dPp =
    input.change90dPct !== null && input.solChange90dPct !== null
      ? input.change90dPct - input.solChange90dPct
      : null;
  const p4Status: PillarStatus =
    (relativeToSol30dPp ?? -999) > 0 && (relativeToSol90dPp ?? -999) >= -5
      ? "Strong"
      : (relativeToSol30dPp ?? -999) > 0 || (relativeToSol90dPp ?? -999) > 0
        ? "Mixed"
        : "Caution";

  const pillar4: PillarAssessment = {
    number: 4,
    title: "Holding Share vs Solana (Relative Strength)",
    plainQuestion: "Is this asset holding up better than simply holding SOL?",
    status: p4Status,
    headline:
      p4Status === "Strong"
        ? `Outperforming SOL over the past 30 days (${fmtPct(relativeToSol30dPp)} relative)`
        : p4Status === "Mixed"
          ? "Mixed relative performance against SOL"
          : "Lagging SOL across both 30-day and 90-day windows",
    explanation:
      "During market dips, the strongest projects hold onto their value and users better than the wider market. Comparing an asset against SOL shows whether taking extra risk is paying off.",
    metrics: [
      { label: "Sector", value: input.sector },
      { label: "7d Price Move", value: fmtPct(input.change7dPct) },
      { label: "vs SOL (30d)", value: relativeToSol30dPp !== null ? `${relativeToSol30dPp >= 0 ? "+" : ""}${relativeToSol30dPp.toFixed(1)}pp` : "n/a" },
      { label: "vs SOL (90d)", value: relativeToSol90dPp !== null ? `${relativeToSol90dPp >= 0 ? "+" : ""}${relativeToSol90dPp.toFixed(1)}pp` : "n/a" },
    ],
  };

  // --- Pillar 5: Tokenomics & Safety Risks (Unlocks, FDV, Holders, Authorities) ---
  const circulatingPct =
    input.circulatingSupply && input.maxOrTotalSupply && input.maxOrTotalSupply > 0
      ? Math.min(100, (input.circulatingSupply / input.maxOrTotalSupply) * 100)
      : null;
  const fdvToMcap =
    input.fdvUsd && input.marketCapUsd > 0 ? input.fdvUsd / input.marketCapUsd : null;

  const unlockRisk =
    (circulatingPct !== null && circulatingPct < 50) || (fdvToMcap !== null && fdvToMcap > 2.2);
  const authorityRisk = security.isHoneypot || security.mintAuthorityActive || security.freezeAuthorityActive;
  const holderConcentrationRisk = (security.top10HoldersPct ?? 0) >= 60;

  const p5Status: PillarStatus =
    security.isHoneypot || (unlockRisk && holderConcentrationRisk)
      ? "Caution"
      : unlockRisk || authorityRisk || holderConcentrationRisk
        ? "Mixed"
        : "Strong";

  const pillar5: PillarAssessment = {
    number: 5,
    title: "Tokenomics & Safety Risks",
    plainQuestion: "Could future token unlocks or concentrated holders drag the price down?",
    status: p5Status,
    headline:
      p5Status === "Strong"
        ? "Low unlock overhang and clean onchain safety checks"
        : unlockRisk
          ? "Watch future token unlock overhang (FDV is well above market cap)"
          : "Moderate concentration or token authority risk flags to note",
    explanation:
      "Even a strong project can drop if large chunks of locked tokens are about to hit the market. Checking circulating supply %, FDV ratio, top-10 holders, and mint/freeze controls protects against hidden sell pressure.",
    metrics: [
      { label: "Circulating Supply", value: circulatingPct !== null ? `${circulatingPct.toFixed(1)}%` : "n/a" },
      { label: "FDV / Market Cap", value: fdvToMcap !== null ? `${fdvToMcap.toFixed(2)}x` : "n/a" },
      { label: "Top-10 Holders", value: security.top10HoldersPct !== null ? `${security.top10HoldersPct.toFixed(1)}%` : "n/a" },
      { label: "Mint / Freeze Active", value: `${security.mintAuthorityActive ? "Yes" : "No"} / ${security.freezeAuthorityActive ? "Yes" : "No"}` },
    ],
  };

  const pillars: PillarAssessment[] = [pillar1, pillar2, pillar3, pillar4, pillar5];
  const scoreOutOf5 = pillars.reduce((sum, p) => sum + (p.status === "Strong" ? 1 : p.status === "Mixed" ? 0.5 : 0), 0);

  const verdict: ThesisVerdict =
    scoreOutOf5 >= 3.5 && !security.isHoneypot
      ? "Strong Fundamentals"
      : scoreOutOf5 >= 2.25 && !security.isHoneypot
        ? "Watchlist (Mixed Signals)"
        : "High Risk (Caution)";

  const invalidationPriceUsd = Number((input.priceUsd * 0.88).toPrecision(5));
  const targetReferencePriceUsd = Number((input.priceUsd * 1.18).toPrecision(5));

  const bullCase =
    psRatio !== null && psRatio < 5
      ? `${input.name} (${input.symbol.toUpperCase()}) generates an estimated ${fmtUsd(annRev)} in annualized protocol revenue (P/S ${psRatio.toFixed(2)}x), backed by ${fmtUsd(input.solanaLiquidityUsd)} in Solana DEX liquidity.`
      : `${input.name} (${input.symbol.toUpperCase()}) carries ${fmtUsd(input.solanaLiquidityUsd)} in Solana DEX liquidity and ${fmtUsd(input.solanaVolume24hUsd)} in 24h volume inside the ${input.sector} sector (${fmtPct(input.change30dPct)} over 30d).`;

  const bearCase = unlockRisk
    ? `Only ${circulatingPct !== null ? `${circulatingPct.toFixed(0)}%` : "part"} of total supply is circulating (FDV/MCap ${fdvToMcap ? `${fdvToMcap.toFixed(2)}x` : "elevated"}), creating future unlock supply risk if demand slows.`
    : `Price has moved ${fmtPct(input.change30dPct)} over 30 days. A drop below $${invalidationPriceUsd} would invalidate this constructive thesis.`;

  return {
    verdict,
    scoreOutOf5,
    pillars,
    psRatio,
    circulatingPct,
    fdvToMcap,
    volToLiqRatio,
    relativeToSol30dPp,
    bullCase,
    bearCase,
    invalidationPriceUsd,
    targetReferencePriceUsd,
    disclaimer: "Research only, not financial advice. Wissen never says 'buy'.",
  };
}
