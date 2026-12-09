"use client";

import Link from "next/link";
import { useState } from "react";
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
  catalog,
  initialReport,
}: {
  catalog: CatalogAsset[];
  initialReport: InvestmentThesisReport | null;
}) {
  const [report, setReport] = useState<InvestmentThesisReport | null>(initialReport);
  const [activeId, setActiveId] = useState<string>(initialReport?.asset.coinId ?? "collector-crypt");
  const [customId, setCustomId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const protocols = catalog.filter((c) => c.assetKind === "solana-protocol");
  const stocks = catalog.filter((c) => c.assetKind === "tokenized-stock");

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
      setError(err instanceof Error ? err.message : "Could not load investment thesis");
    } finally {
      setLoading(false);
    }
  }

  function handleCustomSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customId.trim()) return;
    void loadThesis(customId);
  }

  const shareText = report
    ? `Wissen 5-Pillar Research Thesis on ${report.asset.name} (${report.asset.symbol.toUpperCase()}): ${report.evaluation.verdict} (${report.evaluation.scoreOutOf5.toFixed(1)}/5).${report.evaluation.psRatio ? ` P/S: ${report.evaluation.psRatio.toFixed(2)}x.` : ""} Wrong if below $${report.evaluation.invalidationPriceUsd}. Research only, not financial advice. Data by CoinGecko API @coingecko_api @superteam`
    : "";

  return (
    <div style={{ display: "grid", gap: 22 }}>
      {/* Asset Picker Card */}
      <section className="card" style={{ display: "grid", gap: 16 }}>
        <div>
          <div className="stat-label" style={{ marginBottom: 8 }}>
            Solana Protocols &amp; Coins
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {protocols.map((item) => (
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
        </div>

        <div>
          <div className="stat-label" style={{ marginBottom: 8 }}>
            Tokenized Stocks on Solana (RWAs)
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {stocks.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`btn btn-sm${activeId === item.id ? " btn-primary" : ""}`}
                disabled={loading}
                onClick={() => loadThesis(item.id)}
              >
                {item.symbol} <span style={{ opacity: 0.8, fontWeight: 500 }}>({item.label})</span>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleCustomSubmit} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            className="input"
            style={{ flex: "1 1 240px" }}
            placeholder="Or type any CoinGecko Solana coin ID (e.g. bonk, drift-protocol, solana)..."
            value={customId}
            onChange={(e) => setCustomId(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
            {loading ? "Analyzing 5 Pillars…" : "Analyze Coin"}
          </button>
        </form>

        {error && (
          <div className="card card-navy" role="alert" style={{ padding: 14 }}>
            <strong>Note:</strong> {error}
          </div>
        )}
      </section>

      {!report && !loading && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <h3 style={{ margin: 0 }}>Pick any Solana coin or tokenized stock above</h3>
          <p className="muted" style={{ margin: 0 }}>
            Wissen runs a live 5-pillar Stock-and-Flow fundamental check using CoinGecko market, onchain liquidity,
            supply, and DefiLlama protocol revenue data.
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={() => loadThesis("collector-crypt")}>
              Load Collector Crypt (CARDS) Thesis
            </button>
          </div>
        </div>
      )}

      {loading && (
        <div className="card card-tint" style={{ textAlign: "center", padding: "32px 20px" }}>
          <strong>Running 5-pillar fundamental analysis on {activeId}…</strong>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.86rem" }}>
            Checking CoinGecko markets, 90-day consistency, Solana DEX liquidity, top-10 holders, and DefiLlama revenue.
          </p>
        </div>
      )}

      {report && !loading && (
        <>
          {/* Verdict Banner */}
          <section className="card card-navy" style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
              <div>
                <div className="stat-label" style={{ color: "#9eb8ee", display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <SolanaLogo size={13} />
                  <span>5-Pillar Investment Thesis · {report.asset.sector}</span>
                </div>
                <h2 style={{ margin: "6px 0 4px", fontSize: "clamp(1.5rem, 4vw, 2.1rem)", color: "#ffffff" }}>
                  {report.asset.name} ({report.asset.symbol.toUpperCase()})
                </h2>
                <p className="tabular" style={{ margin: 0, color: "#c5d3f0", fontSize: "0.92rem" }}>
                  Price {fmtPrice(report.asset.priceUsd)} · Market Cap {fmtUsd(report.asset.marketCapUsd)}
                  {report.evaluation.psRatio !== null ? ` · Price/Sales ${report.evaluation.psRatio.toFixed(2)}x` : ""}
                </p>
              </div>

              <div style={{ display: "grid", gap: 6, justifyItems: "end" }}>
                <span className="pill pill-blue" style={{ fontSize: "0.85rem", padding: "6px 14px" }}>
                  {report.evaluation.verdict}
                </span>
                <span className="tabular" style={{ color: "#9eb8ee", fontSize: "0.82rem", fontWeight: 700 }}>
                  Fundamental Score: {report.evaluation.scoreOutOf5.toFixed(1)} / 5.0
                </span>
              </div>
            </div>

            {/* Bull Case, Bear Case, Wrong-If-Below */}
            <div className="grid-2" style={{ margin: 0 }}>
              <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 14, border: "1px solid rgba(255,255,255,0.18)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>
                  Bull Case (Why It Could Work)
                </div>
                <p style={{ margin: "6px 0 0", fontSize: "0.9rem", lineHeight: 1.55, color: "#ffffff" }}>
                  {report.evaluation.bullCase}
                </p>
              </div>
              <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 12, padding: 14, border: "1px solid rgba(255,255,255,0.18)" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>
                  Bear Case &amp; Wrong-If-Below Level
                </div>
                <p style={{ margin: "6px 0 0", fontSize: "0.9rem", lineHeight: 1.55, color: "#ffffff" }}>
                  {report.evaluation.bearCase}
                </p>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  <XLogo size={13} />
                  <span>Share Thesis on X</span>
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
                <Link href="/scorecard" className="btn btn-sm">
                  View Graded Scorecard →
                </Link>
              </div>
              <span style={{ fontSize: "0.76rem", color: "#9eb8ee" }}>{report.evaluation.disclaimer}</span>
            </div>
          </section>

          {/* The 5 Numbered Pillars */}
          <section style={{ display: "grid", gap: 16 }}>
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
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.84rem", lineHeight: 1.5 }}>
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

          <div className="card" style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <CoinGeckoLogo size={16} />
              <strong style={{ fontSize: "0.9rem" }}>100% Real-Time Fundamentals (CoinGecko API + DefiLlama)</strong>
            </div>
            <SourceDrilldown label="Inspect every endpoint behind this 5-pillar thesis" sources={report.sources} />
          </div>
        </>
      )}
    </div>
  );
}
