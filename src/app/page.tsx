import Link from "next/link";
import { listForecasts, summarizeScorecard } from "@/lib/forecasts/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const forecasts = await listForecasts();
  const summary = summarizeScorecard(forecasts);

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
          <Link href="/verify" className="btn">
            Verify a Solana Stamp
          </Link>
        </div>
      </section>

      <section className="bento-4" aria-label="Live track record">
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

        <div className="card">
          <div className="stat-label">On-Chain Stamps</div>
          <div className="stat-value tabular">{summary.stamped}</div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            SHA-256 hashes anchored with Solana Memo
          </p>
        </div>

        <div className="card card-tint">
          <div className="stat-label">Data Integrity</div>
          <div className="stat-value" style={{ fontSize: "1.35rem", marginTop: 10 }}>
            Code computes.
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            AI writes prose only; every number links to CoinGecko
          </p>
        </div>

        <div className="card">
          <div className="stat-label">Lead Module</div>
          <div className="stat-value" style={{ fontSize: "1.35rem", marginTop: 10 }}>
            Rotation Delta
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            Week-on-week sector share with concentration &amp; scale checks
          </p>
        </div>
      </section>

      <section className="grid">
        <div className="card card-lift">
          <h3 style={{ margin: "0 0 8px" }}>Narrative Rotation Tracker</h3>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            Filters 3,000+ Solana ecosystem tokens down by onchain Solana liquidity, volume, and pool age, then measures
            week-on-week sector share shifts with and without the largest token.
          </p>
        </div>
        <div className="card card-lift">
          <h3 style={{ margin: "0 0 8px" }}>Scorecard (Expectation vs Reality)</h3>
          <p className="muted" style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
            Every call is scored automatically against fresh CoinGecko data as Hit, Miss, or Open—using clear labels,
            icons, and blue/navy contrast.
          </p>
          <Link href="/scorecard" className="btn btn-sm">
            View Scorecard →
          </Link>
        </div>
        <div className="card card-lift">
          <h3 style={{ margin: "0 0 8px" }}>Verified on Solana</h3>
          <p className="muted" style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
            Paste any forecast payload or hash to recompute its canonical SHA-256 and check it live against the Solana
            Memo transaction.
          </p>
          <Link href="/verify" className="btn btn-sm">
            Open Verify →
          </Link>
        </div>
      </section>
    </>
  );
}
