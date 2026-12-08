import Link from "next/link";
import { listForecasts, summarizeScorecard } from "@/lib/forecasts/store";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [forecasts, rotation] = await Promise.all([
    listForecasts(),
    readShortReport<RotationResult>("rotation-latest"),
  ]);
  const summary = summarizeScorecard(forecasts);
  const leaderRow = rotation?.report.sectors.find((s) => s.sector === rotation.report.leader) ?? null;

  return (
    <>
      <section className="hero">
        <span className="pill pill-blue">Solana Ecosystem · Track 1</span>
        <h1>
          Solana research that <em>gets graded.</em>
        </h1>
        <p className="lead">
          Each week Wissen measures which Solana sectors are gaining market share, builds a thesis with bull case, bear
          case and invalidation level, and stamps every forecast on Solana so it can never be edited—only scored.
        </p>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 26 }}>
          <Link href="/scorecard" className="btn btn-primary">
            Open Scorecard ({summary.total}) →
          </Link>
          <Link href="/issue" className="btn btn-navy">
            Read Weekly Issue
          </Link>
          <Link href="/verify" className="btn">
            Verify a Solana Stamp
          </Link>
        </div>
      </section>

      <section className="bento-4" aria-label="Live track record and rotation leader">
        <div className="card card-navy">
          <div className="stat-label" style={{ color: "#9eb8ee" }}>
            Public Track Record
          </div>
          <div className="stat-value tabular">
            {summary.hitRatePct === null ? `${summary.open} Open` : `${summary.hitRatePct.toFixed(0)}% Hit`}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            {summary.hits} Hit · {summary.misses} Miss · {summary.open} Open
          </p>
        </div>

        <div className="card card-tint">
          <div className="stat-label">Weekly Rotation Leader</div>
          <div className="stat-value tabular">
            {leaderRow ? `${leaderRow.sector} ${leaderRow.deltaPp >= 0 ? "+" : ""}${leaderRow.deltaPp.toFixed(2)}pp` : "Run rotation"}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            {leaderRow
              ? `${leaderRow.tokenCount} tokens · ${leaderRow.shareNowPct.toFixed(1)}% tracked share`
              : "7d market-share Rotation Delta"}
          </p>
        </div>

        <div className="card">
          <div className="stat-label">On-Chain Stamps</div>
          <div className="stat-value tabular">{summary.stamped}</div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            SHA-256 hashes anchored with Solana Memo
          </p>
        </div>

        <div className="card">
          <div className="stat-label">Data Integrity</div>
          <div className="stat-value" style={{ fontSize: "1.35rem", marginTop: 10 }}>
            Code computes.
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            AI writes prose only; Number-Check + human approval gate
          </p>
        </div>
      </section>

      <section className="grid">
        <div className="card card-lift">
          <h3 style={{ margin: "0 0 8px" }}>Weekly Issue &amp; Rotation</h3>
          <p className="muted" style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
            Interactive 7-day Rotation Delta chart with Ex-Largest concentration check, equal-weight scale check, and
            top-3 protocol comparison.
          </p>
          <Link href="/issue" className="btn btn-sm">
            Open Weekly Issue →
          </Link>
        </div>

        <div className="card card-lift">
          <h3 style={{ margin: "0 0 8px" }}>Daily Altcoin Spotlights</h3>
          <p className="muted" style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
            Two Solana altcoins per day from the leading sectors, with Solana DEX liquidity, top-10 holder concentration,
            and authority checks.
          </p>
          <Link href="/spotlights" className="btn btn-sm">
            View Spotlights →
          </Link>
        </div>

        <div className="card card-lift">
          <h3 style={{ margin: "0 0 8px" }}>Filtered Gainers &amp; News</h3>
          <p className="muted" style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
            Top 10 weekly movers stripped of illiquid junk, plus CoinGecko headline triggers wrapped in live liquidity
            and AI insights.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href="/gainers" className="btn btn-sm">
              Gainers →
            </Link>
            <Link href="/news" className="btn btn-sm">
              News Stories →
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
