import Link from "next/link";
import { CoinGeckoLogo, SolanaLogo } from "@/components/BrandLogos";
import { HeroCarousel } from "@/components/HeroCarousel";
import { listForecasts, summarizeScorecard } from "@/lib/forecasts/store";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";
import { buildInvestmentThesis, type InvestmentThesisReport } from "@/lib/thesis/build";
import { resolveWeeklyFeaturedPick } from "@/lib/thesis/schedule";

export const dynamic = "force-dynamic";

const fmtPriceShort = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

export default async function Home() {
  const [forecasts, rotation, weeklyPick] = await Promise.all([
    listForecasts(),
    readShortReport<RotationResult>("rotation-latest"),
    resolveWeeklyFeaturedPick(),
  ]);

  let weeklyReport: InvestmentThesisReport | null = null;
  if (process.env.COINGECKO_API_KEY?.trim()) {
    weeklyReport = await buildInvestmentThesis(weeklyPick.coinId).catch(() => null);
  }

  const summary = summarizeScorecard(forecasts);
  const leaderRow = rotation?.report.sectors.find((s) => s.sector === rotation.report.leader) ?? null;
  const featuredCalls = forecasts.slice(0, 2);

  const thesisTitle = `${weeklyPick.name} (${weeklyPick.symbol.toUpperCase()}):`;

  const thesisMetrics = weeklyReport
    ? [
        { label: `Week ${weeklyPick.weekKey}`, value: weeklyReport.asset.sector },
        { label: "Live Price", value: fmtPriceShort(weeklyReport.asset.priceUsd) },
        { label: "Reference Goal", value: fmtPriceShort(weeklyReport.evaluation.targetReferencePriceUsd) },
        { label: "Wrong If Below", value: fmtPriceShort(weeklyReport.evaluation.invalidationPriceUsd) },
      ]
    : [
        { label: "Active Week", value: weeklyPick.weekKey },
        { label: "Featured Coin", value: `$${weeklyPick.symbol.toUpperCase()}` },
        { label: "Framework", value: "5 Real Pillars" },
        { label: "Refreshes", value: "Every Mon UTC" },
      ];

  return (
    <>
      {/* 1. FULL-HERO ANIMATED SHOWCASE CAROUSEL (Slide 1 = This Week's Investment Thesis) */}
      <section className="hero" style={{ paddingTop: 24, paddingBottom: 12 }}>
        <HeroCarousel
          thesisTitle={thesisTitle}
          thesisMetrics={thesisMetrics}
          leaderLabel={
            leaderRow
              ? `${leaderRow.sector} ${leaderRow.deltaPp >= 0 ? "+" : ""}${leaderRow.deltaPp.toFixed(2)}pp`
              : "6 Solana Sectors"
          }
          totalCalls={summary.total}
          stampedCalls={summary.stamped}
        />
      </section>

      {/* 2. LIVE TRACK RECORD */}
      <section className="landing-section" id="track-record" style={{ marginTop: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill pill-blue" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <SolanaLogo size={13} />
              <span>Live Track Record</span>
            </span>
            <h2 style={{ margin: "8px 0 0", fontSize: "clamp(1.5rem, 4vw, 2.1rem)", letterSpacing: "-0.03em" }}>
              Calls locked on Solana Mainnet
            </h2>
          </div>
          <Link href="/scorecard" className="btn btn-sm btn-primary">
            Open Full Scorecard →
          </Link>
        </div>

        <div className="bento-4" style={{ margin: 0 }}>
          <div className="card card-navy">
            <div className="stat-label" style={{ color: "#9eb8ee" }}>Public Track Record</div>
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
              Permanent Memo proofs, never edited
            </p>
          </div>

          <div className="card">
            <div className="stat-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <CoinGeckoLogo size={13} />
              <span>100% Real Data</span>
            </div>
            <div className="stat-value" style={{ fontSize: "clamp(1.1rem, 3vw, 1.35rem)", marginTop: 8 }}>
              Zero Guesswork
            </div>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.8rem" }}>
              Every number links back to CoinGecko
            </p>
          </div>
        </div>

        {featuredCalls.length > 0 && (
          <div className="grid-2" style={{ margin: 0 }}>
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
                    <h3 style={{ margin: "0 0 4px", fontSize: "1.2rem", letterSpacing: "-0.02em" }}>
                      <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} style={{ color: "var(--navy)" }}>
                        {p.kind === "token"
                          ? `${p.tokenName} (${p.symbol.toUpperCase()})`
                          : `${p.sector} Sector Call`}
                      </Link>
                    </h3>
                    <p className="muted tabular" style={{ margin: 0, fontSize: "0.85rem", fontWeight: 600 }}>
                      {p.kind === "token"
                        ? `Start $${p.entryPriceUsd} · Goal $${p.targetPriceUsd} · Wrong below $${p.invalidationPriceUsd}`
                        : `Start ${p.baselineSharePct.toFixed(1)}% share · Goal +${p.targetDeltaPp.toFixed(2)}pp in ${p.horizonDays} days`}
                    </p>
                  </div>

                  <p className="muted" style={{ margin: 0, fontSize: "0.88rem", lineHeight: 1.55 }}>
                    {p.kind === "token" ? p.bullCase : p.rationale}
                  </p>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link href={p.kind === "token" ? "/thesis" : "/issue"} className="btn btn-sm">
                      {p.kind === "token" ? "Read Full Thesis →" : "Read Weekly Issue →"}
                    </Link>
                    <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} className="btn btn-sm btn-primary">
                      Verify &amp; Share
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. THE PROBLEM SECTION */}
      <section className="landing-section" id="problem">
        <div>
          <span className="pill">The Problem</span>
          <h2 style={{ margin: "8px 0 6px", fontSize: "clamp(1.5rem, 4vw, 2.2rem)", letterSpacing: "-0.03em" }}>
            Why most crypto research fails everyday readers
          </h2>
          <p className="lead">
            Finding honest, easy-to-understand Solana research is harder than it should be.
          </p>
        </div>

        <div className="grid-3" style={{ margin: 0 }}>
          <div className="card" style={{ display: "grid", gap: 8 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>01 · Hidden Misses</span>
            <h3 style={{ margin: 0 }}>Bad calls quietly disappear</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Influencers delete wrong tweets and brag only about their winners. Readers have no way to check an
              analyst&apos;s real track record.
            </p>
          </div>

          <div className="card" style={{ display: "grid", gap: 8 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>02 · Fake Volume &amp; Junk</span>
            <h3 style={{ margin: 0 }}>Single metrics lie</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Trading volume can be washed in minutes, and micro-cap rug coins flood &ldquo;Top Gainer&rdquo; lists
              without real Solana liquidity behind them.
            </p>
          </div>

          <div className="card" style={{ display: "grid", gap: 8 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>03 · Wall-Street Jargon</span>
            <h3 style={{ margin: 0 }}>Too complex to verify or share</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Most dashboards dump 20 raw charts with zero explanation of what matters, leaving beginners lost and pros
              wasting hours piecing data together.
            </p>
          </div>
        </div>
      </section>

      {/* 4. THE SOLUTION SECTION */}
      <section className="landing-section" id="solution">
        <div className="card card-tint" style={{ display: "grid", gap: 20 }}>
          <div>
            <span className="pill pill-blue">The Solution</span>
            <h2 style={{ margin: "8px 0 6px", fontSize: "clamp(1.5rem, 4vw, 2.2rem)", letterSpacing: "-0.03em" }}>
              Wissen publishes clear Solana research you can actually verify
            </h2>
            <p className="lead">
              Every week we run the real onchain math, explain what it means in plain English, and lock our calls on
              Solana Mainnet so anyone can grade us.
            </p>
          </div>

          <div className="grid-3" style={{ margin: 0 }}>
            <div className="code-box" style={{ fontFamily: "inherit", background: "#ffffff", display: "grid", gap: 6 }}>
              <div className="stat-label" style={{ color: "var(--blue)" }}>Permanent Proof</div>
              <strong>Locked on Solana Mainnet</strong>
              <p className="muted" style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.5 }}>
                Every weekly thesis and sector call is hashed (SHA-256) and written to Solana via the Memo program
                before it plays out.
              </p>
            </div>

            <div className="code-box" style={{ fontFamily: "inherit", background: "#ffffff", display: "grid", gap: 6 }}>
              <div className="stat-label" style={{ color: "var(--blue)" }}>5-Pillar Math</div>
              <strong>Stock &amp; Flow Fundamentals</strong>
              <p className="muted" style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.5 }}>
                We combine cash inflows, Solana DEX liquidity, real protocol revenue (P/S ratio), 90-day consistency,
                and token unlock risk checks.
              </p>
            </div>

            <div className="code-box" style={{ fontFamily: "inherit", background: "#ffffff", display: "grid", gap: 6 }}>
              <div className="stat-label" style={{ color: "var(--blue)" }}>Built to Share</div>
              <strong>Verify &amp; Share in 1 Click</strong>
              <p className="muted" style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.5 }}>
                Check any call against live CoinGecko news and Solana Mainnet, then share straight to X, WhatsApp, or
                download a crisp Instagram PNG card.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. THE BENEFITS SECTION */}
      <section className="landing-section" id="benefits">
        <div>
          <span className="pill">Benefits</span>
          <h2 style={{ margin: "8px 0 6px", fontSize: "clamp(1.5rem, 4vw, 2.2rem)", letterSpacing: "-0.03em" }}>
            What you get every week, 100% free
          </h2>
        </div>

        <div className="grid-2" style={{ margin: 0 }}>
          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <h3 style={{ margin: 0 }}>Save hours of research every week</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Instead of juggling 10 tabs, open Wissen once a week to read the leading Solana sector, the Top 3
              protocols, and this week&apos;s featured Investment Thesis.
            </p>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <h3 style={{ margin: 0 }}>Avoid thin, risky traps</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Every coin on Wissen must pass real Solana DEX liquidity ($250k+), daily volume ($25k+), pool age (14+
              days), holder concentration, and mint/freeze checks.
            </p>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <h3 style={{ margin: 0 }}>Clear Bull Case, Bear Case &amp; Wrong-If-Below</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              We never shout &ldquo;buy&rdquo;. Every thesis clearly states why it could work, what could go wrong, and
              the exact price that proves the idea wrong.
            </p>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <h3 style={{ margin: 0 }}>Share credible, source-backed cards</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Every number carries a clickable CoinGecko source and a Solana Mainnet proof, so anything you share to X,
              WhatsApp, or Instagram stands up to scrutiny.
            </p>
          </div>
        </div>
      </section>

      {/* 6. COMPARISON SECTION */}
      <section className="landing-section" id="comparison">
        <div>
          <span className="pill pill-blue">Comparison</span>
          <h2 style={{ margin: "8px 0 6px", fontSize: "clamp(1.5rem, 4vw, 2.2rem)", letterSpacing: "-0.03em" }}>
            Wissen vs Typical Crypto Research
          </h2>
        </div>

        <div className="grid-2" style={{ margin: 0 }}>
          <div className="card" style={{ display: "grid", gap: 10 }}>
            <div className="stat-label">Typical Crypto Threads &amp; Calls</div>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: "0.9rem", color: "var(--muted)" }}>
              <li>Wrong predictions quietly deleted or edited</li>
              <li>Hype based on a single 24-hour volume spike</li>
              <li>Illiquid micro-caps mixed into &ldquo;Top Gainers&rdquo;</li>
              <li>No clear invalidation level or risk flags</li>
              <li>No way to verify numbers against live sources</li>
            </ul>
          </div>

          <div className="card card-navy" style={{ display: "grid", gap: 10 }}>
            <div className="stat-label" style={{ color: "#9eb8ee", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <SolanaLogo size={13} />
              <span>Wissen on Solana Mainnet</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8, fontSize: "0.9rem" }}>
              <li>Every call hashed and permanently locked on Solana Mainnet</li>
              <li>5-pillar Stock &amp; Flow math (liquidity, revenue, P/S, unlocks)</li>
              <li>Strict $250k+ Solana DEX liquidity &amp; 14-day pool age gate</li>
              <li>Every thesis lists Bull Case, Bear Case &amp; Wrong-If-Below</li>
              <li>Every figure links straight to live CoinGecko API endpoints</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 7. HOW IT WORKS SECTION */}
      <section className="landing-section" id="how-it-works">
        <div>
          <span className="pill">How It Works</span>
          <h2 style={{ margin: "8px 0 6px", fontSize: "clamp(1.5rem, 4vw, 2.2rem)", letterSpacing: "-0.03em" }}>
            From live market data to a graded scorecard in 3 steps
          </h2>
        </div>

        <div className="grid-3" style={{ margin: 0 }}>
          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>Step 1 · Run the Math</span>
            <h3 style={{ margin: 0 }}>Filter Solana &amp; Find the Leader</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Code pulls fresh CoinGecko and DefiLlama data, screens out illiquid tokens, identifies the winning Solana
              sector, and scores this week&apos;s featured Investment Thesis.
            </p>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>Step 2 · Lock on Solana</span>
            <h3 style={{ margin: 0 }}>Stamp the Digital Fingerprint</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Wissen hashes the forecast into a SHA-256 fingerprint and stamps it on Solana Mainnet using the Memo
              program so it can never be altered after the fact.
            </p>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 10 }}>
            <span className="pill pill-navy" style={{ justifySelf: "start" }}>Step 3 · Grade &amp; Share</span>
            <h3 style={{ margin: 0 }}>Expectation vs Reality</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Fresh CoinGecko prices automatically grade every call Hit, Miss, or Open. Anyone can verify the proof on
              Solana and share cards to X, WhatsApp, or Instagram.
            </p>
          </div>
        </div>
      </section>

      {/* 8. USE CASES SECTION */}
      <section className="landing-section" id="use-cases">
        <div>
          <span className="pill pill-blue">Use Cases</span>
          <h2 style={{ margin: "8px 0 6px", fontSize: "clamp(1.5rem, 4vw, 2.2rem)", letterSpacing: "-0.03em" }}>
            What you can use Wissen for
          </h2>
          <p className="lead">
            Built for anyone who wants clear, verifiable Solana insight without the noise.
          </p>
        </div>

        <div className="grid-2" style={{ margin: 0 }}>
          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <span className="pill" style={{ justifySelf: "start" }}>Weekly Solana Readers</span>
            <h3 style={{ margin: 0 }}>Spot where capital is rotating</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Open the Weekly Issue and Investment Thesis every Monday to see which Solana sectors and cash-flowing
              protocols are gaining real market share.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/thesis" className="btn btn-sm">Read This Week&apos;s Thesis →</Link>
            </div>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <span className="pill" style={{ justifySelf: "start" }}>Crypto Beginners</span>
            <h3 style={{ margin: 0 }}>Learn fundamentals in plain English</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Every report explains liquidity, protocol revenue, Price-to-Sales ratios, and unlock risks without heavy
              jargon so you can learn how real analysts evaluate coins.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/issue" className="btn btn-sm">Explore Weekly Issue →</Link>
            </div>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <span className="pill" style={{ justifySelf: "start" }}>Creators &amp; Community Leads</span>
            <h3 style={{ margin: 0 }}>Share verified research cards</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Verify any call against Solana Mainnet and live CoinGecko news, then export ready-to-post PNG cards for
              Instagram, X threads, and WhatsApp groups.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/verify" className="btn btn-sm">Open Verify &amp; Share →</Link>
            </div>
          </div>

          <div className="card card-lift" style={{ display: "grid", gap: 8 }}>
            <span className="pill" style={{ justifySelf: "start" }}>Solana Traders &amp; Builders</span>
            <h3 style={{ margin: 0 }}>Track personal watchlists on-chain</h3>
            <p className="muted" style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>
              Connect Phantom or Solflare on the Scorecard to build a personal watchlist, inspect daily safety-checked
              spotlights, and share Solana Blinks.
            </p>
            <div style={{ marginTop: 4 }}>
              <Link href="/scorecard" className="btn btn-sm">Open Scorecard →</Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FAQs SECTION */}
      <section className="landing-section" id="faqs">
        <div>
          <span className="pill">FAQs</span>
          <h2 style={{ margin: "8px 0 6px", fontSize: "clamp(1.5rem, 4vw, 2.2rem)", letterSpacing: "-0.03em" }}>
            Frequently asked questions
          </h2>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          <details className="faq-item" open>
            <summary>
              <span>Is Wissen free to use?</span>
              <span className="faq-plus">+</span>
            </summary>
            <p className="muted" style={{ margin: "10px 0 0", lineHeight: 1.6, fontSize: "0.9rem" }}>
              Yes. Reading the Weekly Investment Thesis, Sector Rotation Issue, Daily Spotlights, Scorecard, and
              downloading verified share cards is 100% free.
            </p>
          </details>

          <details className="faq-item">
            <summary>
              <span>Is Wissen financial advice?</span>
              <span className="faq-plus">+</span>
            </summary>
            <p className="muted" style={{ margin: "10px 0 0", lineHeight: 1.6, fontSize: "0.9rem" }}>
              No. Wissen publishes educational research only and never says &ldquo;buy&rdquo;. Every thesis includes a
              Bull Case, a Bear Case, risk flags, and a clear &ldquo;Wrong If Below&rdquo; level so you can make your
              own decisions.
            </p>
          </details>

          <details className="faq-item">
            <summary>
              <span>How do I know Wissen does not edit or delete wrong calls?</span>
              <span className="faq-plus">+</span>
            </summary>
            <p className="muted" style={{ margin: "10px 0 0", lineHeight: 1.6, fontSize: "0.9rem" }}>
              Every call is turned into a SHA-256 digital fingerprint and stamped permanently onto Solana Mainnet via
              the Memo program. On the Verify page, you can even change 1 digit of a call and watch Solana immediately
              flag the mismatch.
            </p>
          </details>

          <details className="faq-item">
            <summary>
              <span>Where does Wissen get its numbers?</span>
              <span className="faq-plus">+</span>
            </summary>
            <p className="muted" style={{ margin: "10px 0 0", lineHeight: 1.6, fontSize: "0.9rem" }}>
              Code computes every number directly from live CoinGecko API market, onchain liquidity, holder, and news
              endpoints, paired with DefiLlama public protocol revenue and TVL feeds. Click &ldquo;Inspect data
              sources&rdquo; on any card to see the exact endpoints and timestamps.
            </p>
          </details>

          <details className="faq-item">
            <summary>
              <span>How do I share Wissen insights on X, WhatsApp, or Instagram?</span>
              <span className="faq-plus">+</span>
            </summary>
            <p className="muted" style={{ margin: "10px 0 0", lineHeight: 1.6, fontSize: "0.9rem" }}>
              Open any call on the Verify &amp; Share page, click Verify Now to confirm its Solana Mainnet stamp and
              live news context, then tap Share on X, Share on WhatsApp, or Download Instagram Card (1080x1080 PNG).
            </p>
          </details>
        </div>
      </section>
    </>
  );
}
