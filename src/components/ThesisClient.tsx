"use client";

import Link from "next/link";
import { useState } from "react";
import type { ForecastRecord } from "@/lib/forecasts/schema";
import type { CatalogAsset, InvestmentThesisReport } from "@/lib/thesis/build";
import type { PillarStatus } from "@/lib/thesis/evaluate";
import { CoinGeckoLogo, SolanaLogo, WhatsAppLogo, XLogo } from "./BrandLogos";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

function PillarPill({ status }: { status: PillarStatus }) {
  if (status === "Strong") {
    return (
      <span className="status-badge status-hit" style={{ fontSize: "0.72rem" }}>
        <span>✓</span>
        <span>Strong</span>
      </span>
    );
  }
  if (status === "Caution") {
    return (
      <span className="status-badge status-miss" style={{ fontSize: "0.72rem" }}>
        <span>!</span>
        <span>Caution</span>
      </span>
    );
  }
  return (
    <span className="status-badge status-open" style={{ fontSize: "0.72rem" }}>
      <span>◷</span>
      <span>Mixed</span>
    </span>
  );
}

export function ThesisClient({
  featuredForecast,
  catalog,
  initialReport,
}: {
  featuredForecast: ForecastRecord | null;
  catalog: CatalogAsset[];
  initialReport: InvestmentThesisReport | null;
}) {
  const [report, setReport] = useState<InvestmentThesisReport | null>(initialReport);
  const [activeId, setActiveId] = useState<string>(initialReport?.asset.coinId ?? "collector-crypt");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadThesis(id: string) {
    const clean = id.trim().toLowerCase();
    if (!clean) return;
    setActiveId(clean);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/thesis?id=${encodeURIComponent(clean)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Request failed (HTTP ${res.status})`);
      setReport(json as InvestmentThesisReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this week's investment thesis");
    } finally {
      setLoading(false);
    }
  }

  const isMainPick = activeId === "collector-crypt";
  const shareText = report
    ? `This Week's Wissen Solana Investment Thesis: ${report.asset.name} (${report.asset.symbol.toUpperCase()}) rated ${report.evaluation.verdict} (${report.evaluation.scoreOutOf5.toFixed(1)}/5).${report.evaluation.psRatio ? ` P/S ratio: ${report.evaluation.psRatio.toFixed(2)}x.` : ""} Wrong if below $${report.evaluation.invalidationPriceUsd}. Research only, not financial advice. Data by CoinGecko API @coingecko_api @superteam`
    : "";

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {error && (
        <div className="card card-navy" role="alert" style={{ padding: 16 }}>
          <strong>Could not load live numbers:</strong> {error}
        </div>
      )}

      {!report && !loading && (
        <div className="card" style={{ display: "grid", gap: 12 }}>
          <span className="pill pill-blue" style={{ justifySelf: "start" }}>
            Live Weekly Report
          </span>
          <h3 style={{ margin: 0 }}>Load This Week&apos;s Full 5-Pillar Investment Thesis</h3>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            Wissen computes every figure live from CoinGecko and DefiLlama so numbers are never stale. Tap below to
            read this week&apos;s featured Solana report.
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={() => loadThesis("collector-crypt")}>
              Read This Week&apos;s Thesis (CARDS)
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="card card-tint" style={{ textAlign: "center", padding: "36px 20px" }}>
          <strong>Loading live 5-pillar research report for {activeId}…</strong>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.86rem" }}>
            Pulling live CoinGecko prices, 90-day trend, Solana DEX liquidity, holder checks, and DefiLlama revenue.
          </p>
        </div>
      )}

      {report && !loading && (
        <>
          {/* Editorial Lead Card */}
          <section className="card card-navy" style={{ display: "grid", gap: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="pill pill-blue">
                    {isMainPick ? "Featured Weekly Pick" : "Additional Research Note"}
                  </span>
                  <span className="pill" style={{ background: "rgba(255,255,255,0.12)", color: "#ffffff", borderColor: "rgba(255,255,255,0.28)" }}>
                    {report.asset.sector}
                  </span>
                  {isMainPick && featuredForecast?.stamp && (
                    <span className="solana-stamp">
                      <SolanaLogo size={13} />
                      <span>Locked on Solana Mainnet</span>
                    </span>
                  )}
                </div>

                <h2 style={{ margin: "12px 0 6px", fontSize: "clamp(1.6rem, 4.2vw, 2.3rem)", color: "#ffffff", letterSpacing: "-0.03em" }}>
                  Why {report.asset.name} ({report.asset.symbol.toUpperCase()}) stands out on Solana this week
                </h2>
                <p className="tabular" style={{ margin: 0, color: "#c5d3f0", fontSize: "0.94rem" }}>
                  Live Price {fmtPrice(report.asset.priceUsd)} · Market Cap {fmtUsd(report.asset.marketCapUsd)}
                  {report.evaluation.psRatio !== null ? ` · Price/Sales ${report.evaluation.psRatio.toFixed(2)}x` : ""}
                  {report.fundamentals?.revenue30dUsd ? ` · 30d Protocol Revenue ${fmtUsd(report.fundamentals.revenue30dUsd)}` : ""}
                </p>
              </div>

              <div style={{ display: "grid", gap: 4, justifyItems: "end" }}>
                <span className="pill pill-blue" style={{ fontSize: "0.86rem", padding: "6px 14px" }}>
                  {report.evaluation.verdict}
                </span>
                <span className="tabular" style={{ color: "#9eb8ee", fontSize: "0.82rem", fontWeight: 700 }}>
                  5-Pillar Score: {report.evaluation.scoreOutOf5.toFixed(1)} / 5.0
                </span>
              </div>
            </div>

            {/* Key Levels Strip */}
            <div className="bento-4" style={{ margin: 0 }}>
              <div style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 13, border: "1px solid rgba(255,255,255,0.16)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>Current Price</div>
                <div className="tabular" style={{ fontSize: "1.2rem", fontWeight: 800, marginTop: 4, color: "#ffffff" }}>
                  {fmtPrice(report.asset.priceUsd)}
                </div>
              </div>
              <div style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 13, border: "1px solid rgba(255,255,255,0.16)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>Reference Goal</div>
                <div className="tabular" style={{ fontSize: "1.2rem", fontWeight: 800, marginTop: 4, color: "#60a5fa" }}>
                  {fmtPrice(
                    isMainPick && featuredForecast?.payload.kind === "token"
                      ? featuredForecast.payload.targetPriceUsd
                      : report.evaluation.targetReferencePriceUsd,
                  )}
                </div>
              </div>
              <div style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 13, border: "1px solid rgba(255,255,255,0.16)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>Wrong If Below</div>
                <div className="tabular" style={{ fontSize: "1.2rem", fontWeight: 800, marginTop: 4, color: "#ffffff" }}>
                  {fmtPrice(
                    isMainPick && featuredForecast?.payload.kind === "token"
                      ? featuredForecast.payload.invalidationPriceUsd
                      : report.evaluation.invalidationPriceUsd,
                  )}
                </div>
              </div>
              <div style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 13, border: "1px solid rgba(255,255,255,0.16)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>Price / Sales</div>
                <div className="tabular" style={{ fontSize: "1.2rem", fontWeight: 800, marginTop: 4, color: "#60a5fa" }}>
                  {report.evaluation.psRatio !== null ? `${report.evaluation.psRatio.toFixed(2)}x` : "N/A"}
                </div>
              </div>
            </div>

            {/* Bull & Bear Case */}
            <div className="grid-2" style={{ margin: 0 }}>
              <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 15, border: "1px solid rgba(255,255,255,0.18)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>
                  The Opportunity (Bull Case)
                </div>
                <p style={{ margin: "6px 0 0", fontSize: "0.92rem", lineHeight: 1.6, color: "#ffffff" }}>
                  {report.evaluation.bullCase}
                </p>
              </div>
              <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 15, border: "1px solid rgba(255,255,255,0.18)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>
                  The Risk (Bear Case)
                </div>
                <p style={{ margin: "6px 0 0", fontSize: "0.92rem", lineHeight: 1.6, color: "#ffffff" }}>
                  {report.evaluation.bearCase}
                </p>
              </div>
            </div>

            {/* Share & Verify Actions */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  <XLogo size={13} />
                  <span>Share on X</span>
                </a>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-sm"
                >
                  <WhatsAppLogo size={14} />
                  <span>Share on WhatsApp</span>
                </a>
                {isMainPick && featuredForecast && (
                  <Link href={`/verify?id=${encodeURIComponent(featuredForecast.id)}`} className="btn btn-sm">
                    <SolanaLogo size={13} />
                    <span>Verify Mainnet Stamp</span>
                  </Link>
                )}
                <Link href="/scorecard" className="btn btn-sm">
                  See Scorecard →
                </Link>
              </div>
              <span style={{ fontSize: "0.76rem", color: "#9eb8ee" }}>{report.evaluation.disclaimer}</span>
            </div>
          </section>

          {/* The 5-Pillar Research Report */}
          <section style={{ display: "grid", gap: 16 }}>
            <div>
              <span className="pill">Full 5-Pillar Breakdown</span>
              <h2 style={{ margin: "8px 0 0", fontSize: "clamp(1.35rem, 3.6vw, 1.8rem)", letterSpacing: "-0.03em" }}>
                How we reached this thesis
              </h2>
            </div>

            {report.evaluation.pillars.map((pillar) => (
              <article key={pillar.number} className="card" style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span className="pill pill-navy">Pillar {pillar.number}</span>
                      <PillarPill status={pillar.status} />
                    </div>
                    <h3 style={{ margin: "8px 0 2px", fontSize: "1.22rem", letterSpacing: "-0.02em" }}>
                      {pillar.title}
                    </h3>
                    <p className="muted" style={{ margin: 0, fontSize: "0.86rem", fontWeight: 600 }}>
                      {pillar.plainQuestion}
                    </p>
                  </div>
                </div>

                <div className="code-box" style={{ fontFamily: "inherit", background: "var(--blue-tint)", borderColor: "var(--blue)" }}>
                  <strong style={{ color: "var(--navy)" }}>{pillar.headline}</strong>
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.86rem", lineHeight: 1.55 }}>
                    {pillar.explanation}
                  </p>
                </div>

                <div className="bento-4" style={{ margin: 0 }}>
                  {pillar.metrics.map((m) => (
                    <div key={m.label} className="code-box">
                      <div className="stat-label">{m.label}</div>
                      <div className="tabular" style={{ fontSize: "1.05rem", fontWeight: 800, marginTop: 4, color: "var(--navy)" }}>
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </section>

          {/* Source transparency */}
          <div className="card" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <CoinGeckoLogo size={16} />
              <strong style={{ fontSize: "0.9rem" }}>100% Real-Time Data (CoinGecko API + DefiLlama)</strong>
            </div>
            <SourceDrilldown label="Inspect every data source behind this thesis" sources={report.sources} />
          </div>
        </>
      )}

      {/* Secondary archive / also covered this week (tucked cleanly at the bottom) */}
      <section className="card card-tint" style={{ display: "grid", gap: 12 }}>
        <div>
          <div className="stat-label">Also Covered in Wissen&apos;s Weekly Watchlist</div>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.86rem" }}>
            Want to compare this week&apos;s main pick against other top Solana coins or tokenized stocks? Tap any note
            below to read its 5-pillar report.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {catalog.slice(0, 10).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`btn btn-sm${activeId === item.id ? " btn-navy" : ""}`}
              disabled={loading}
              onClick={() => loadThesis(item.id)}
            >
              {item.symbol} <span style={{ opacity: 0.75, fontWeight: 500 }}>({item.label})</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
