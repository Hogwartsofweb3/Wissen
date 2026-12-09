import type { ForecastRecord } from "../forecasts/schema";
import type { ScorecardSummary } from "../forecasts/store";
import type { SpotlightsResult } from "../modules/spotlights";
import type { RotationResult } from "../rotation/build";
import type { DraftRecord } from "../writing/drafts";

/**
 * Pure deterministic exporters for Weekly Digest & X Thread (SPEC Section 3.8).
 *
 * Every number comes strictly from computed reports and logged forecasts.
 * Always human-gated (copied/exported by the editor, never auto-posted).
 */

export type TweetItem = {
  index: number;
  text: string;
  chars: number;
  overLimit: boolean;
};

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPp = (n: number | null) => (n === null ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}pp`);

export function buildXThread(opts: {
  rotation: RotationResult | null;
  forecasts: ForecastRecord[];
  summary: ScorecardSummary;
  spotlights: SpotlightsResult | null;
  includeHackathonTags?: boolean;
}): TweetItem[] {
  const tweets: string[] = [];
  const { rotation, forecasts, summary, spotlights } = opts;
  const tags = opts.includeHackathonTags ? "\n\n@coingecko_api @superteam" : "";

  if (rotation) {
    const r = rotation.report;
    const leader = r.sectors.find((s) => s.sector === r.leader) ?? r.sectors[0];
    const laggard = r.sectors[r.sectors.length - 1];

    tweets.push(
      `1/ Wissen Weekly Solana Rotation (${rotation.generatedAt.slice(0, 10)})\n\n` +
        `Tracked universe: ${r.tokenCount} liquid Solana tokens (${fmtUsd(r.trackedMcapNowUsd)}, was ${fmtUsd(r.trackedMcap7dUsd)} 7d ago).\n\n` +
        `Leader: ${leader.sector} ${fmtPp(leader.deltaPp)} (${leader.shareNowPct.toFixed(1)}% share).` +
        tags,
    );

    tweets.push(
      `2/ Concentration & Scale Check on ${leader.sector}:\n\n` +
        `• Overall Delta: ${fmtPp(leader.deltaPp)} across ${leader.tokenCount} tokens\n` +
        `• Ex-Largest (${leader.largest?.symbol.toUpperCase() ?? "top"}): ${fmtPp(leader.deltaExLargestPp)}\n` +
        `• Equal-Weight 7d Index: ${leader.indexEqualWeightPct >= 0 ? "+" : ""}${leader.indexEqualWeightPct.toFixed(1)}%\n` +
        `• Breadth Up: ${Math.round(leader.breadthUpPct)}%`,
    );

    const lines = r.sectors
      .slice(0, 5)
      .map((s) => `${s.sector}: ${fmtPp(s.deltaPp)} (${s.shareNowPct.toFixed(1)}%)`)
      .join("\n");
    tweets.push(
      `3/ Full 7d Solana Sector Rotation Delta:\n\n${lines}\n\nLaggard: ${laggard.sector} (${fmtPp(laggard.deltaPp)}).`,
    );
  }

  const thesis = forecasts.find((f) => f.payload.kind === "token");
  if (thesis && thesis.payload.kind === "token") {
    const p = thesis.payload;
    tweets.push(
      `4/ Stamped Weekly Thesis: ${p.symbol.toUpperCase()} (${p.sector})\n\n` +
        `Entry: $${p.entryPriceUsd} | Target: $${p.targetPriceUsd} | Invalidation: $${p.invalidationPriceUsd} (${p.horizonDays}d)\n` +
        `SHA-256: ${thesis.hash.slice(0, 16)}...\n` +
        (thesis.stamp ? `Proof: ${thesis.stamp.explorerUrl}` : "Unstamped draft"),
    );
  }

  if (spotlights && spotlights.spotlights.length) {
    const spLines = spotlights.spotlights
      .map(
        (s) =>
          `• ${s.symbol.toUpperCase()} (${s.sector}): ${s.change7dPct >= 0 ? "+" : ""}${s.change7dPct.toFixed(1)}% 7d | Liq ${fmtUsd(s.solanaLiquidityUsd)}`,
      )
      .join("\n");
    tweets.push(`5/ Daily Solana Spotlights (${spotlights.date}):\n\n${spLines}`);
  }

  tweets.push(
    `${tweets.length + 1}/ Public Scorecard (Expectation vs Reality):\n\n` +
      `${summary.total} logged calls (${summary.stamped} stamped on Solana) · ${summary.hits} Hit · ${summary.misses} Miss · ${summary.open} Open.\n\n` +
      `Research only, not financial advice. Data by CoinGecko API.`,
  );

  return tweets.map((text, idx) => ({
    index: idx + 1,
    text,
    chars: text.length,
    overLimit: text.length > 280,
  }));
}

export function buildWeeklyEmailDigest(opts: {
  rotation: RotationResult | null;
  forecasts: ForecastRecord[];
  summary: ScorecardSummary;
  spotlights: SpotlightsResult | null;
  weeklyNote: DraftRecord | null;
}): string {
  const { rotation, forecasts, summary, spotlights, weeklyNote } = opts;
  const date = rotation?.generatedAt.slice(0, 10) ?? new Date().toISOString().slice(0, 10);
  const parts: string[] = [
    `# Wissen Weekly Solana Research (${date})`,
    `_Solana research that gets graded._`,
    "",
    `## Public Scorecard`,
    `- Logged forecasts: **${summary.total}** (${summary.stamped} stamped on Solana via Memo)`,
    `- Track record: **${summary.hits} Hit · ${summary.misses} Miss · ${summary.open} Open**` +
      (summary.hitRatePct !== null ? ` (${summary.hitRatePct.toFixed(1)}% hit rate)` : ""),
    "",
  ];

  if (rotation) {
    const r = rotation.report;
    parts.push(`## 7-Day Narrative Rotation (${r.tokenCount} Verified Solana Tokens)`);
    parts.push(`Tracked market cap: ${fmtUsd(r.trackedMcapNowUsd)} (was ${fmtUsd(r.trackedMcap7dUsd)} 7 days ago).`);
    parts.push("");
    parts.push("| Sector | Tokens | Share | Delta | Ex-Largest | EW Index |");
    parts.push("|---|---:|---:|---:|---:|---:|");
    for (const s of r.sectors) {
      parts.push(
        `| ${s.sector}${s.sector === r.leader ? " (Leader)" : ""} | ${s.tokenCount} | ${s.shareNowPct.toFixed(1)}% | ${fmtPp(s.deltaPp)} | ${fmtPp(s.deltaExLargestPp)} | ${s.indexEqualWeightPct >= 0 ? "+" : ""}${s.indexEqualWeightPct.toFixed(1)}% |`,
      );
    }
    parts.push("");
  }

  if (weeklyNote) {
    parts.push(`## Weekly Narrative Note (${weeklyNote.status})`);
    parts.push(weeklyNote.body);
    parts.push("");
  }

  if (forecasts.length) {
    parts.push(`## Stamped Solana Mainnet Calls (Expectation vs Reality)`);
    for (const f of forecasts.slice(0, 5)) {
      const status = f.score?.status ?? "Open";
      if (f.payload.kind === "token") {
        parts.push(
          `### ${f.payload.tokenName} ($${f.payload.symbol.toUpperCase()}) · ${f.payload.sector} [${status}]`,
        );
        parts.push(
          `- **Levels (${f.payload.horizonDays}d window):** Entry $${f.payload.entryPriceUsd} · Goal $${f.payload.targetPriceUsd} · Wrong if below $${f.payload.invalidationPriceUsd}`,
        );
        parts.push(`- **Bull Case:** ${f.payload.bullCase}`);
        parts.push(`- **Bear Case:** ${f.payload.bearCase}`);
        if (f.stamp) {
          parts.push(`- **Solana Proof:** ${f.stamp.explorerUrl} (SHA-256: \`${f.hash.slice(0, 16)}...\`)`);
        }
        parts.push("");
      } else {
        parts.push(`### ${f.payload.sector} Sector Rotation Call [${status}]`);
        parts.push(
          `- **Expectation (${f.payload.horizonDays}d window):** Starting share ${f.payload.baselineSharePct.toFixed(2)}% · Goal ${fmtPp(f.payload.targetDeltaPp)}`,
        );
        parts.push(`- **Why:** ${f.payload.rationale}`);
        if (f.stamp) {
          parts.push(`- **Solana Proof:** ${f.stamp.explorerUrl} (SHA-256: \`${f.hash.slice(0, 16)}...\`)`);
        }
        parts.push("");
      }
    }
  }

  parts.push(`## Safety Filters Applied to Every Coin`);
  parts.push(`- Solana DEX Liquidity >= $250,000 · 24h Solana Volume >= $25,000 · Pool Age >= 14 days · Market Cap >= $1.0M`);
  parts.push(`- Read live charts, 6-slide thesis, and verify on-chain proofs at https://wissen-three.vercel.app/`);
  parts.push("");

  if (spotlights && spotlights.spotlights.length) {
    parts.push(`## Daily Spotlights (${spotlights.date})`);
    for (const sp of spotlights.spotlights) {
      parts.push(
        `- **${sp.name} (${sp.symbol.toUpperCase()})** (${sp.sector}) · 7d ${sp.change7dPct >= 0 ? "+" : ""}${sp.change7dPct.toFixed(1)}% · Solana DEX Liq ${fmtUsd(sp.solanaLiquidityUsd)}`,
      );
    }
    parts.push("");
  }

  parts.push("---");
  parts.push("Research only, not financial advice. Wissen never says \"buy\". Data by CoinGecko API.");
  return parts.join("\n");
}
