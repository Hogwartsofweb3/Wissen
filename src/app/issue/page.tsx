import { IssueClient } from "@/components/IssueClient";
import { RANKING, SECTOR_PRIORITY, UNIVERSE } from "@/lib/config";
import type { ProtocolComparisonResult } from "@/lib/modules/comparison";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";
import { buildInvestmentThesis, type InvestmentThesisReport } from "@/lib/thesis/build";
import { resolveWeeklyFeaturedPick } from "@/lib/thesis/schedule";
import { listDrafts } from "@/lib/writing/drafts";

export const dynamic = "force-dynamic";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

export default async function WeeklyIssuePage() {
  const [rotation, comparison, drafts, weeklyPick] = await Promise.all([
    readShortReport<RotationResult>("rotation-latest"),
    readShortReport<ProtocolComparisonResult>("comparison-latest"),
    listDrafts(),
    resolveWeeklyFeaturedPick(),
  ]);

  let weeklyReport: InvestmentThesisReport | null = null;
  if (process.env.COINGECKO_API_KEY?.trim()) {
    weeklyReport = await buildInvestmentThesis(weeklyPick.coinId).catch(() => null);
  }

  const weeklyNote = drafts.find((d) => d.kind === "weekly_note") ?? null;

  return (
    <section className="hero" style={{ paddingTop: 32, display: "grid", gap: 24 }}>
      <div>
        <span className="pill pill-blue">Weekly Research Issue · {weeklyPick.weekKey}</span>
        <h1 className="page-title">
          Where money is moving on <em>Solana.</em>
        </h1>
        <p className="lead">
          Each coin is counted once under its main category ({SECTOR_PRIORITY.join(", ")}). Any category with fewer than{" "}
          {RANKING.minTokensPerSector} active coins is marked thin so a single coin cannot distort the leaderboard.
        </p>
      </div>

      {/* Published universe config strip */}
      <div className="card card-tint" style={{ display: "grid", gap: 6 }}>
        <div className="stat-label">Safety Filters Applied to Every Coin</div>
        <div className="tabular" style={{ fontSize: "0.88rem", fontWeight: 700 }}>
          Solana Liquidity ≥ {fmtUsd(UNIVERSE.minSolanaLiquidityUsd)} · Daily Volume ≥{" "}
          {fmtUsd(UNIVERSE.minSolanaVolume24hUsd)} · Pool Age ≥ {UNIVERSE.minPoolAgeDays} days · Market Cap ≥{" "}
          {fmtUsd(UNIVERSE.minMarketCapUsd)}
        </div>
      </div>

      <IssueClient
        initialRotation={rotation}
        initialComparison={comparison}
        weeklyNote={weeklyNote}
        weeklyPick={weeklyPick}
        weeklyReport={weeklyReport}
      />
    </section>
  );
}
