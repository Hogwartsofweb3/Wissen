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
  const featuredCalls = forecasts.slice(0, 2);

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <span className="pill pill-blue">Solana Ecosystem · Verifiable Research</span>
        <h1>
          Solana research that <em>gets graded.</em>
        </h1>
        <p className="lead">
          Each week Wissen tracks which Solana sectors are gaining market share, builds a thesis with bull case, bear
          case and invalidation level, and stamps every forecast on Solana so it can never be edited—only scored.
        </p>

        <div className="hero-ctas">
          <Link href="/scorecard" className="btn btn-primary">
            Open Scorecard ({summary.total}) →
          </Link>
          <Link href="/issue" className="btn btn-navy">
            Read Weekly Issue
          </Link>
          <Link href="/verify" className="btn">
            ◆ Verify a Stamp
          </Link>
        </div>
      </section>

      {/* Orphan-free 2x2 (mobile) / 4x1 (desktop) Bento */}
      <section className="bento-4" aria-label="Live track record and ecosystem overview">
        <div className="card card-navy">
          <div className="stat-label" style={{ color: "#9eb8ee" }}>
            Public Track Record
          </div>
          <div className="stat-value tabular">
            {summary.hitRatePct === null ? `${summary.open} Open` : `${summary.hitRatePct.toFixed(0)}% Hit`}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
            {summary.hits} Hit · {summary.misses} Miss · {summary.open} Open
          </p>
        </div>

        <div className="card card-tint">
          <div className="stat-label">Weekly Rotation Leader</div>
          <div className="stat-value tabular">
            {leaderRow
              ? `${leaderRow.sector} ${leaderRow.deltaPp >= 0 ? "+" : ""}${leaderRow.deltaPp.toFixed(2)}pp`
              : "6 Sectors"}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
            {leaderRow
              ? `${leaderRow.tokenCount} tokens · ${leaderRow.shareNowPct.toFixed(1)}% share`
              : "RWA · DePIN · AI · DeFi · Payments · Memes"}
          </p>
        </div>

        <div className="card">
          <div className="stat-label">Solana Memo Stamps</div>
          <div className="stat-value tabular">{summary.stamped}</div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
            Immutable SHA-256 proofs on-chain
          </p>
        </div>

        <div className="card">
          <div className="stat-label">Data Integrity</div>
          <div className="stat-value" style={{ fontSize: "clamp(1.15rem, 3.2vw, 1.4rem)", marginTop: 8 }}>
            Code computes.
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
            Number-Check gate + human approval
          </p>
        </div>
      </section>

      {/* Latest Stamped Calls right on the homepage so readers get immediate proof */}
      {featuredCalls.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div>
              <span className="pill">Live Track Record Preview</span>
              <h2 style={{ margin: "8px 0 0", fontSize: "clamp(1.45rem, 3.8vw, 1.9rem)", letterSpacing: "-0.03em" }}>
                Latest stamped calls
              </h2>
            </div>
            <Link href="/scorecard" className="btn btn-sm">
              View full Scorecard →
            </Link>
          </div>

          <div className="grid-2" style={{ marginTop: 0 }}>
            {featuredCalls.map((rec) => {
              const p = rec.payload;
              const st = rec.score?.status ?? "Open";
              return (
                <article key={rec.id} className="card card-lift" style={{ display: "grid", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                      <span
                        className={`status-badge ${st === "Hit" ? "status-hit" : st === "Miss" ? "status-miss" : "status-open"}`}
                      >
                        <span>{st === "Hit" ? "✓" : st === "Miss" ? "✕" : "◷"}</span>
                        <span>{st}</span>
                      </span>
                      <span className="pill">{p.sector}</span>
                    </div>
                    {rec.stamp && (
                      <span className="solana-stamp">
                        <span>◆</span>
                        <span>Solana {rec.stamp.cluster}</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 style={{ margin: "0 0 4px", fontSize: "1.22rem", letterSpacing: "-0.02em" }}>
                      <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} style={{ color: "var(--navy)" }}>
                        {p.kind === "token"
                          ? `${p.tokenName} (${p.symbol.toUpperCase()}) Thesis`
                          : `${p.sector} Sector Rotation Call`}
                      </Link>
                    </h3>
                    <p className="muted tabular" style={{ margin: 0, fontSize: "0.86rem", fontWeight: 600 }}>
                      {p.kind === "token"
                        ? `Entry $${p.entryPriceUsd} · Target $${p.targetPriceUsd} · Invalidation $${p.invalidationPriceUsd}`
                        : `Baseline ${p.baselineSharePct.toFixed(2)}% share · Target ${p.targetDeltaPp >= 0 ? "+" : ""}${p.targetDeltaPp.toFixed(2)}pp (${p.horizonDays}d)`}
                    </p>
                  </div>

                  <p className="muted" style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.55 }}>
                    {p.kind === "token" ? p.bullCase : p.rationale}
                  </p>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
                    <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} className="btn btn-sm">
                      Inspect Call →
                    </Link>
                    <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} className="btn btn-sm btn-primary">
                      Verify on Solana
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* How Wissen works — 3-step visual strip (1-col mobile, 3-col desktop, zero orphans) */}
      <section style={{ marginTop: 36 }}>
        <div style={{ marginBottom: 14 }}>
          <span className="pill pill-blue">How Wissen Works</span>
          <h2 style={{ margin: "8px 0 0", fontSize: "clamp(1.45rem, 3.8vw, 1.9rem)", letterSpacing: "-0.03em" }}>
            Evidence first. Verified on-chain.
          </h2>
        </div>

        <div className="grid-3" style={{ marginTop: 0 }}>
          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>
              01 · Filter &amp; Compute
            </span>
            <h3 style={{ margin: 0 }}>Weekly Issue &amp; Rotation</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Screens Solana tokens by real DEX liquidity, 24h volume, and pool age, then measures 7-day Rotation Delta
              with an Ex-Largest concentration check.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/issue" className="btn btn-sm">
                Open Weekly Issue →
              </Link>
            </div>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>
              02 · Stamp on Solana
            </span>
            <h3 style={{ margin: 0 }}>Immutable Memo Proofs</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Every thesis and sector call is hashed into canonical SHA-256 and anchored via the Solana Memo program—so
              nobody can quietly edit a losing call.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/verify" className="btn btn-sm">
                Verify Any Stamp →
              </Link>
            </div>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>
              03 · Spotlights &amp; Movers
            </span>
            <h3 style={{ margin: 0 }}>Daily Research &amp; Share</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Two daily spotlights with holder &amp; authority checks, filtered Top 10 weekly movers, news stories,
              shareable SVG cards, and Solana Blinks.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
              <Link href="/spotlights" className="btn btn-sm">
                Spotlights →
              </Link>
              <Link href="/share" className="btn btn-sm">
                Share Studio →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
