import Link from "next/link";
import { CoinGeckoLogo, SolanaLogo } from "@/components/BrandLogos";
import { HeroCarousel } from "@/components/HeroCarousel";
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
      {/* Welcoming Hero */}
      <section className="hero">
        <span className="pill pill-blue" style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
          <SolanaLogo size={13} />
          <span>Solana Research · Live on Mainnet</span>
        </span>
        <h1>
          Solana research that <em>gets graded.</em>
        </h1>
        <p className="lead">
          Every week, Wissen shows where money is moving across Solana in plain English. Every prediction is locked on
          the Solana blockchain so it can never be changed later, then graded Hit or Miss against real market prices.
        </p>

        <div className="hero-ctas">
          <Link href="/scorecard" className="btn btn-primary">
            See the Scorecard ({summary.total}) →
          </Link>
          <Link href="/issue" className="btn btn-navy">
            Read Weekly Issue
          </Link>
          <Link href="/verify" className="btn">
            <SolanaLogo size={14} />
            <span>Verify &amp; Share</span>
          </Link>
        </div>

        {/* Clickable left-to-right Feature Carousel */}
        <HeroCarousel
          leaderLabel={
            leaderRow
              ? `${leaderRow.sector} ${leaderRow.deltaPp >= 0 ? "+" : ""}${leaderRow.deltaPp.toFixed(2)}pp`
              : "6 Solana Sectors"
          }
          totalCalls={summary.total}
        />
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
          <div className="stat-label">Leading Solana Sector</div>
          <div className="stat-value tabular">
            {leaderRow
              ? `${leaderRow.sector} ${leaderRow.deltaPp >= 0 ? "+" : ""}${leaderRow.deltaPp.toFixed(2)}pp`
              : "6 Sectors"}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
            {leaderRow
              ? `${leaderRow.tokenCount} liquid coins · ${leaderRow.shareNowPct.toFixed(1)}% share`
              : "RWA · DePIN · AI · DeFi · Payments · Memes"}
          </p>
        </div>

        <div className="card">
          <div className="stat-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <SolanaLogo size={12} />
            <span>Solana Mainnet Stamps</span>
          </div>
          <div className="stat-value tabular">{summary.stamped}</div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
            Locked on-chain, never edited
          </p>
        </div>

        <div className="card">
          <div className="stat-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <CoinGeckoLogo size={13} />
            <span>Verified Data</span>
          </div>
          <div className="stat-value" style={{ fontSize: "clamp(1.15rem, 3.2vw, 1.4rem)", marginTop: 8 }}>
            100% Real Data
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
            Every number links back to CoinGecko
          </p>
        </div>
      </section>

      {/* Latest Stamped Calls right on the homepage */}
      {featuredCalls.length > 0 && (
        <section style={{ marginTop: 32 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <div>
              <span className="pill">Live Track Record</span>
              <h2 style={{ margin: "8px 0 0", fontSize: "clamp(1.45rem, 3.8vw, 1.9rem)", letterSpacing: "-0.03em" }}>
                Latest calls locked on Solana
              </h2>
            </div>
            <Link href="/scorecard" className="btn btn-sm">
              See all calls →
            </Link>
          </div>

          <div className="grid-2" style={{ marginTop: 0 }}>
            {featuredCalls.map((rec) => {
              const p = rec.payload;
              const st = rec.score?.status ?? "Open";
              const isMainnet = rec.stamp?.cluster === "mainnet-beta";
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
                        <SolanaLogo size={12} />
                        <span>{isMainnet ? "Solana Mainnet" : "Solana Devnet"}</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 style={{ margin: "0 0 4px", fontSize: "1.22rem", letterSpacing: "-0.02em" }}>
                      <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} style={{ color: "var(--navy)" }}>
                        {p.kind === "token"
                          ? `${p.tokenName} (${p.symbol.toUpperCase()})`
                          : `${p.sector} Sector Call`}
                      </Link>
                    </h3>
                    <p className="muted tabular" style={{ margin: 0, fontSize: "0.86rem", fontWeight: 600 }}>
                      {p.kind === "token"
                        ? `Start $${p.entryPriceUsd} · Goal $${p.targetPriceUsd} · Wrong below $${p.invalidationPriceUsd}`
                        : `Start ${p.baselineSharePct.toFixed(1)}% share · Goal +${p.targetDeltaPp.toFixed(2)}pp in ${p.horizonDays} days`}
                    </p>
                  </div>

                  <p className="muted" style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.55 }}>
                    {p.kind === "token" ? p.bullCase : p.rationale}
                  </p>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
                    <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} className="btn btn-sm">
                      View Details →
                    </Link>
                    <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} className="btn btn-sm btn-primary">
                      Verify &amp; Share
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Simple 3-step explanation for beginners and pros */}
      <section style={{ marginTop: 36 }}>
        <div style={{ marginBottom: 14 }}>
          <span className="pill pill-blue">Simple &amp; Transparent</span>
          <h2 style={{ margin: "8px 0 0", fontSize: "clamp(1.45rem, 3.8vw, 1.9rem)", letterSpacing: "-0.03em" }}>
            How Wissen works in 3 steps
          </h2>
        </div>

        <div className="grid-3" style={{ marginTop: 0 }}>
          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>
              Step 1 · Spot the Trend
            </span>
            <h3 style={{ margin: 0 }}>Weekly Sector Rotation</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              We filter out tiny, risky coins and track which Solana sectors (like RWA, AI, DeFi, or Memecoins) are
              growing their share of the market this week.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/issue" className="btn btn-sm">
                Read Weekly Issue →
              </Link>
            </div>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>
              Step 2 · Lock the Proof
            </span>
            <h3 style={{ margin: 0 }}>Saved on Solana Mainnet</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Before a call plays out, we save its digital fingerprint on Solana. That proves we never quietly edit or
              delete a wrong call later.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/verify" className="btn btn-sm">
                Verify &amp; Share →
              </Link>
            </div>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>
              Step 3 · Grade &amp; Share
            </span>
            <h3 style={{ margin: 0 }}>Daily Picks &amp; Top Movers</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Check two daily altcoin spotlights with safety checks, browse filtered top weekly gainers, and share
              verified cards to X, WhatsApp, or Instagram.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
              <Link href="/spotlights" className="btn btn-sm">
                Spotlights →
              </Link>
              <Link href="/gainers" className="btn btn-sm">
                Top Movers →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Why Trust Wissen: clear comparison banner */}
      <section style={{ marginTop: 36 }}>
        <div className="card card-tint" style={{ display: "grid", gap: 16 }}>
          <div>
            <span className="pill pill-navy">Why Readers Come Back</span>
            <h2 style={{ margin: "8px 0 4px", fontSize: "clamp(1.35rem, 3.6vw, 1.75rem)", letterSpacing: "-0.03em" }}>
              Crypto research without hidden misses
            </h2>
          </div>

          <div className="grid-2" style={{ margin: 0 }}>
            <div className="code-box" style={{ fontFamily: "inherit", background: "#ffffff", display: "grid", gap: 6 }}>
              <div className="stat-label">Typical Crypto Threads</div>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 5, fontSize: "0.88rem", color: "var(--muted)" }}>
                <li>Deleted tweets when calls go wrong</li>
                <li>Illiquid micro-caps mixed into top gainers</li>
                <li>Made-up numbers with no source link</li>
              </ul>
            </div>

            <div className="code-box" style={{ fontFamily: "inherit", background: "var(--navy)", color: "var(--paper)", display: "grid", gap: 6 }}>
              <div className="stat-label" style={{ color: "#9eb8ee" }}>
                Wissen on Solana Mainnet
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 5, fontSize: "0.88rem" }}>
                <li>Every forecast hashed &amp; locked via Solana Memo</li>
                <li>Strict $250k+ Solana DEX liquidity &amp; pool-age filter</li>
                <li>Every number verified against live CoinGecko API data</li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
