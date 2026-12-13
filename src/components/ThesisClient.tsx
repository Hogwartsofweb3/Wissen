"use client";

import { toBlob } from "html-to-image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ForecastRecord } from "@/lib/forecasts/schema";
import type { CatalogAsset, InvestmentThesisReport } from "@/lib/thesis/build";
import type { PillarStatus } from "@/lib/thesis/evaluate";
import type { WeeklyPickDecision } from "@/lib/thesis/schedule";
import { CoinGeckoLogo, SolanaLogo } from "./BrandLogos";
import { CardShareBar } from "./CardShareBar";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number | null) => {
  if (n === null || !Number.isFinite(n)) return "n/a";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${Math.round(n).toLocaleString()}`;
};

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

const fmtPct = (n: number | null) =>
  n === null || !Number.isFinite(n) ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;

function RelativeStrengthChart({
  data,
  symbol,
}: {
  data: { date: string; assetIdx: number; solIdx: number }[];
  symbol: string;
}) {
  if (data.length < 4) return null;
  const W = 560;
  const H = 132;
  const padX = 12;
  const padY = 14;
  const allVals = [...data.map((d) => d.assetIdx), ...data.map((d) => d.solIdx), 100];
  const min = Math.min(...allVals);
  const max = Math.max(...allVals);
  const span = max - min || 1;
  const xFor = (i: number) => padX + (i / (data.length - 1)) * (W - padX * 2);
  const yFor = (v: number) => H - padY - ((v - min) / span) * (H - padY * 2);
  const assetPts = data.map((d, i) => `${xFor(i).toFixed(1)},${yFor(d.assetIdx).toFixed(1)}`).join(" ");
  const solPts = data.map((d, i) => `${xFor(i).toFixed(1)},${yFor(d.solIdx).toFixed(1)}`).join(" ");
  const base100Y = yFor(100);
  const last = data[data.length - 1];

  return (
    <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 12, padding: "12px 14px", border: "1px solid rgba(255,255,255,0.16)", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, fontSize: "0.74rem" }}>
        <span style={{ color: "#9eb8ee", fontWeight: 700 }}>90-Day Indexed Trend (Start = 100)</span>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }} className="tabular">
          <span style={{ color: "#60a5fa", fontWeight: 800 }}>● ${symbol.toUpperCase()}: {last.assetIdx.toFixed(0)}</span>
          <span style={{ color: "#c5d3f0", fontWeight: 700 }}>- - SOL: {last.solIdx.toFixed(0)}</span>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} aria-label={`90-day ${symbol} vs SOL chart`}>
        <line x1={padX} y1={base100Y} x2={W - padX} y2={base100Y} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 4" strokeWidth="1" />
        <polyline fill="none" stroke="#9eb8ee" strokeDasharray="5 4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={solPts} />
        <polyline fill="none" stroke="#60a5fa" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" points={assetPts} />
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "#8fa9de" }} className="tabular">
        <span>{data[0].date}</span>
        <span>{data[Math.floor(data.length / 2)].date}</span>
        <span>{last.date}</span>
      </div>
    </div>
  );
}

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
  weeklySchedule,
}: {
  featuredForecast: ForecastRecord | null;
  catalog: CatalogAsset[];
  initialReport: InvestmentThesisReport | null;
  weeklySchedule: WeeklyPickDecision;
}) {
  const [report, setReport] = useState<InvestmentThesisReport | null>(initialReport);
  const [activeId, setActiveId] = useState<string>(initialReport?.asset.coinId ?? weeklySchedule.coinId);
  const [slideIdx, setSlideIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const deckRef = useRef<HTMLDivElement>(null);

  async function downloadAllSlides() {
    if (!report || !deckRef.current) return;
    const startIdx = slideIdx;
    const sym = report.asset.symbol.toLowerCase();
    try {
      for (let i = 0; i < 6; i++) {
        setSlideIdx(i);
        setBatchProgress(`Exporting slide 0${i + 1} / 06...`);
        await new Promise((r) => setTimeout(r, 480));
        const el = deckRef.current;
        if (!el) break;
        const blob = await toBlob(el, {
          pixelRatio: 2,
          backgroundColor: "#0B1F4B",
          cacheBust: true,
          filter: (node) => !(node instanceof HTMLElement && node.dataset?.shareIgnore === "true"),
        });
        if (blob) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `wissen-thesis-${sym}-slide-0${i + 1}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      }
      setSlideIdx(startIdx);
      setBatchProgress("Saved all 6 slides (PNG)!");
      setTimeout(() => setBatchProgress(null), 3500);
    } catch {
      setBatchProgress("Could not export all slides. Try downloading slide by slide.");
    }
  }

  async function loadThesis(id: string) {
    const clean = id.trim().toLowerCase();
    if (!clean) return;
    setActiveId(clean);
    setSlideIdx(0);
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

  // Auto-load on mount if server cache was cold
  useEffect(() => {
    if (!report && !loading) {
      void loadThesis(weeklySchedule.coinId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isMainPick = activeId === weeklySchedule.coinId;
  const totalSlides = 6;
  const goSlide = (n: number) => setSlideIdx((n + totalSlides) % totalSlides);

  const shareText = report
    ? `This Week's Wissen Solana Investment Thesis: $${report.asset.symbol.toUpperCase()} (${report.asset.name}) rated ${report.evaluation.verdict} (${report.evaluation.scoreOutOf5.toFixed(1)}/5).${report.evaluation.psRatio ? ` P/S: ${report.evaluation.psRatio.toFixed(2)}x.` : ""} Wrong if below $${report.evaluation.invalidationPriceUsd}. Research only, not financial advice. Data by CoinGecko API @coingecko_api @superteam`
    : "";

  const goalPrice =
    isMainPick && featuredForecast?.payload.kind === "token"
      ? featuredForecast.payload.targetPriceUsd
      : report?.evaluation.targetReferencePriceUsd ?? 0;
  const wrongBelow =
    isMainPick && featuredForecast?.payload.kind === "token"
      ? featuredForecast.payload.invalidationPriceUsd
      : report?.evaluation.invalidationPriceUsd ?? 0;

  return (
    <div style={{ display: "grid", gap: 28 }}>
      {/* Weekly Lock & Monday Rotation Status Bar */}
      <div className="card card-tint" style={{ display: "flex", flexDirection: "column", gap: 10, padding: "16px 20px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="pill pill-navy tabular">{weeklySchedule.weekKey}</span>
            <span className="pill pill-blue">
              {weeklySchedule.decision === "retained_high_conviction"
                ? "Retained on High Conviction (4/4 Gates)"
                : "Locked Weekly Focus"}
            </span>
            <span className="muted tabular" style={{ fontSize: "0.82rem" }}>
              Week of Mon {weeklySchedule.weekStartIso} · Next rotation: Mon {weeklySchedule.nextRefreshIso.slice(0, 10)} 00:00 UTC
            </span>
          </div>
          {!isMainPick && (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => loadThesis(weeklySchedule.coinId)}
            >
              Back to This Week&apos;s Pick (${weeklySchedule.symbol.toUpperCase()})
            </button>
          )}
        </div>
        <p style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.5, color: "var(--navy)" }}>
          {weeklySchedule.rationale}
        </p>
        {weeklySchedule.retentionChecks.length > 0 && (
          <details>
            <summary style={{ cursor: "pointer", fontSize: "0.8rem", fontWeight: 700, color: "var(--blue)" }}>
              Inspect the 4-gate High-Conviction Retention Audit
            </summary>
            <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
              {weeklySchedule.retentionChecks.map((chk) => (
                <div key={chk.label} className="code-box" style={{ fontFamily: "inherit", fontSize: "0.8rem", display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <strong>{chk.passed ? "✓" : "✕"} {chk.label}</strong>
                  <span className="muted">{chk.evidence}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      {error && (
        <div className="card card-navy" role="alert" style={{ padding: 16 }}>
          <strong>Could not load live numbers:</strong> {error}
        </div>
      )}

      {loading && (
        <div className="card card-tint" style={{ textAlign: "center", padding: "40px 20px" }}>
          <strong>Preparing 6-slide research deck for {activeId}…</strong>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.86rem" }}>
            Pulling live CoinGecko prices, 90-day trend, Solana DEX liquidity, top-10 holders, and DefiLlama revenue.
          </p>
        </div>
      )}

      {report && !loading && (
        <>
          {/* 6-SLIDE MULTI-PAGE INVESTMENT THESIS DECK (01/06 .. 06/06) */}
          <section style={{ display: "grid", gap: 14 }} aria-label="6-slide investment thesis deck">
            <div
              ref={deckRef}
              style={{
                borderRadius: 22,
                border: "2.25px solid var(--navy)",
                boxShadow: "7px 7px 0 var(--navy)",
                background: "var(--navy)",
                color: "var(--paper)",
                overflow: "hidden",
              }}
            >
              {/* Slide Deck Top Bar */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "14px 24px",
                  borderBottom: "1px solid rgba(255,255,255,0.14)",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <SolanaLogo size={13} />
                  <span>WISSEN INVESTMENT THESIS</span>
                </span>
                <span style={{ color: "#9eb8ee" }}>
                  ${report.asset.symbol.toUpperCase()} · {report.asset.sector.toUpperCase()}
                </span>
              </div>

              {/* Sliding Viewport */}
              <div style={{ overflow: "hidden" }}>
                <div
                  style={{
                    display: "flex",
                    transform: `translateX(-${slideIdx * 100}%)`,
                    transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                >
                  {/* SLIDE 01 / 06: COVER */}
                  <div style={{ flex: "0 0 100%", minWidth: "100%", padding: "32px 26px", minHeight: 380, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
                    <div className="stat-label" style={{ color: "#60a5fa", letterSpacing: "0.1em" }}>
                      {isMainPick ? "THIS WEEK'S FEATURED PICK" : "WEEKLY WATCHLIST NOTE"}
                    </div>
                    <h2 style={{ margin: 0, fontSize: "clamp(2.2rem, 6vw, 3.8rem)", lineHeight: 0.98, letterSpacing: "-0.04em", color: "#ffffff" }}>
                      ${report.asset.symbol.toUpperCase()}
                    </h2>
                    <div style={{ fontSize: "clamp(1.1rem, 2.6vw, 1.45rem)", fontWeight: 700, color: "#93c5fd" }}>
                      {report.asset.name}: {report.evaluation.verdict}
                    </div>
                    <p style={{ margin: 0, maxWidth: "58ch", color: "#c5d3f0", lineHeight: 1.6, fontSize: "0.96rem" }}>
                      {report.evaluation.bullCase}
                    </p>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                      <span className="pill pill-blue">{report.asset.sector.toUpperCase()}</span>
                      <span className="pill" style={{ background: "rgba(255,255,255,0.1)", color: "#ffffff", borderColor: "rgba(255,255,255,0.28)" }}>
                        SCORE {report.evaluation.scoreOutOf5.toFixed(1)} / 5.0
                      </span>
                      {report.evaluation.psRatio !== null && (
                        <span className="pill" style={{ background: "rgba(255,255,255,0.1)", color: "#ffffff", borderColor: "rgba(255,255,255,0.28)" }}>
                          P/S {report.evaluation.psRatio.toFixed(2)}X
                        </span>
                      )}
                      {isMainPick && featuredForecast?.stamp && (
                        <span className="pill" style={{ background: "rgba(29,78,216,0.35)", color: "#ffffff", borderColor: "#60a5fa" }}>
                          SOLANA MAINNET STAMPED
                        </span>
                      )}
                    </div>
                    <div className="muted" style={{ fontSize: "0.78rem", color: "#8fa9de", marginTop: 6 }}>
                      Updated {report.generatedAt.slice(0, 10)} · Live data from CoinGecko API &amp; DefiLlama.
                    </div>
                  </div>

                  {/* SLIDE 02 / 06: SNAPSHOT & TRAILING MULTIPLES */}
                  <div style={{ flex: "0 0 100%", minWidth: "100%", padding: "28px 26px", minHeight: 380, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
                    <div>
                      <div className="stat-label" style={{ color: "#60a5fa" }}>SNAPSHOT &amp; MULTIPLES</div>
                      <h3 style={{ margin: "4px 0 0", fontSize: "clamp(1.3rem, 3.2vw, 1.8rem)", color: "#ffffff" }}>
                        {report.evaluation.psRatio !== null && report.evaluation.psRatio < 5
                          ? "Real revenue at a value multiple."
                          : "Market size, float, and multi-month trend."}
                      </h3>
                    </div>

                    <div className="grid-3" style={{ margin: 0, gap: 10 }}>
                      {[
                        { label: "Live Price", value: fmtPrice(report.asset.priceUsd) },
                        { label: "Market Cap", value: fmtUsd(report.asset.marketCapUsd) },
                        { label: "Circulating Float", value: report.evaluation.circulatingPct !== null ? `${report.evaluation.circulatingPct.toFixed(1)}%` : "n/a" },
                        { label: "7-Day Return", value: fmtPct(report.asset.change7dPct) },
                        { label: "30-Day Return", value: fmtPct(report.asset.change30dPct) },
                        { label: "90-Day Return", value: fmtPct(report.asset.change90dPct) },
                      ].map((m) => (
                        <div key={m.label} style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: "12px 14px", border: "1px solid rgba(255,255,255,0.16)" }}>
                          <div className="tabular" style={{ fontSize: "1.2rem", fontWeight: 800, color: "#ffffff" }}>{m.value}</div>
                          <div style={{ fontSize: "0.74rem", color: "#9eb8ee", marginTop: 2 }}>{m.label}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ background: "rgba(29,78,216,0.22)", borderLeft: "4px solid #60a5fa", borderRadius: 12, padding: "14px 16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
                      <div>
                        <div className="stat-label" style={{ color: "#93c5fd" }}>30d Protocol Revenue</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, color: "#ffffff", marginTop: 2 }}>
                          {fmtUsd(report.fundamentals?.revenue30dUsd ?? null)}
                        </div>
                      </div>
                      <div>
                        <div className="stat-label" style={{ color: "#93c5fd" }}>Annualized Revenue</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, color: "#ffffff", marginTop: 2 }}>
                          {fmtUsd(report.fundamentals?.annualizedRevenueUsd ?? null)}
                        </div>
                      </div>
                      <div>
                        <div className="stat-label" style={{ color: "#93c5fd" }}>Price / Sales (P/S)</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, color: "#60a5fa", marginTop: 2 }}>
                          {report.evaluation.psRatio !== null ? `${report.evaluation.psRatio.toFixed(2)}x` : "n/a"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SLIDE 03 / 06: BIG PICTURE + STOCK & FLOW */}
                  <div style={{ flex: "0 0 100%", minWidth: "100%", padding: "28px 26px", minHeight: 380, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
                    <div>
                      <div className="stat-label" style={{ color: "#60a5fa" }}>THE BIG PICTURE &amp; STOCK / FLOW</div>
                      <h3 style={{ margin: "4px 0 0", fontSize: "clamp(1.3rem, 3.2vw, 1.8rem)", color: "#ffffff" }}>
                        {report.evaluation.pillars[1].headline}
                      </h3>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {[
                        ...report.evaluation.pillars[0].metrics.slice(0, 2),
                        ...report.evaluation.pillars[1].metrics.slice(0, 3),
                      ].map((m) => (
                        <div key={m.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, background: "rgba(255,255,255,0.06)", borderLeft: "3px solid #60a5fa", borderRadius: 10, padding: "10px 14px" }}>
                          <span style={{ color: "#c5d3f0", fontSize: "0.86rem" }}>{m.label}</span>
                          <strong className="tabular" style={{ color: "#ffffff", fontSize: "1.02rem" }}>{m.value}</strong>
                        </div>
                      ))}
                    </div>

                    <p style={{ margin: 0, color: "#9eb8ee", fontSize: "0.84rem", lineHeight: 1.55 }}>
                      {report.evaluation.pillars[1].explanation}
                    </p>
                  </div>

                  {/* SLIDE 04 / 06: RELATIVE STRENGTH VS SOLANA */}
                  <div style={{ flex: "0 0 100%", minWidth: "100%", padding: "28px 26px", minHeight: 380, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
                    <div>
                      <div className="stat-label" style={{ color: "#60a5fa" }}>ECOSYSTEM &amp; RELATIVE STRENGTH</div>
                      <h3 style={{ margin: "4px 0 0", fontSize: "clamp(1.3rem, 3.2vw, 1.8rem)", color: "#ffffff" }}>
                        {report.evaluation.pillars[3].headline}
                      </h3>
                    </div>

                    <div className="grid-2" style={{ margin: 0, gap: 12 }}>
                      {report.evaluation.pillars[3].metrics.map((m) => (
                        <div key={m.label} style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 14, border: "1px solid rgba(255,255,255,0.16)" }}>
                          <div style={{ fontSize: "0.75rem", color: "#9eb8ee" }}>{m.label}</div>
                          <div className="tabular" style={{ fontSize: "1.25rem", fontWeight: 800, color: "#ffffff", marginTop: 4 }}>{m.value}</div>
                        </div>
                      ))}
                    </div>

                    {report.chart90d && report.chart90d.length >= 4 && (
                      <RelativeStrengthChart data={report.chart90d} symbol={report.asset.symbol} />
                    )}

                    <p style={{ margin: 0, color: "#c5d3f0", fontSize: "0.9rem", lineHeight: 1.6 }}>
                      {report.evaluation.pillars[3].explanation}
                    </p>
                  </div>

                  {/* SLIDE 05 / 06: SUPPLY, UNLOCKS & SAFETY RISKS */}
                  <div style={{ flex: "0 0 100%", minWidth: "100%", padding: "28px 26px", minHeight: 380, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
                    <div>
                      <div className="stat-label" style={{ color: "#60a5fa" }}>SUPPLY &amp; RISK CHECK</div>
                      <h3 style={{ margin: "4px 0 0", fontSize: "clamp(1.3rem, 3.2vw, 1.8rem)", color: "#ffffff" }}>
                        {report.evaluation.pillars[4].headline}
                      </h3>
                    </div>

                    <div className="grid-2" style={{ margin: 0, gap: 10 }}>
                      {report.evaluation.pillars[4].metrics.map((m) => (
                        <div key={m.label} style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 13, border: "1px solid rgba(255,255,255,0.16)" }}>
                          <div style={{ fontSize: "0.74rem", color: "#9eb8ee" }}>{m.label}</div>
                          <div className="tabular" style={{ fontSize: "1.12rem", fontWeight: 800, color: "#ffffff", marginTop: 4 }}>{m.value}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ background: "rgba(255,255,255,0.08)", borderLeft: "4px solid #93c5fd", borderRadius: 12, padding: "14px 16px" }}>
                      <div className="stat-label" style={{ color: "#93c5fd" }}>BEAR CASE &amp; DOWNSIDE RISK</div>
                      <p style={{ margin: "6px 0 0", color: "#ffffff", fontSize: "0.9rem", lineHeight: 1.55 }}>
                        {report.evaluation.bearCase}
                      </p>
                    </div>
                  </div>

                  {/* SLIDE 06 / 06: THE VERDICT & KEY LEVELS */}
                  <div style={{ flex: "0 0 100%", minWidth: "100%", padding: "28px 26px", minHeight: 380, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
                    <div>
                      <div className="stat-label" style={{ color: "#60a5fa" }}>THE VERDICT &amp; KEY LEVELS</div>
                      <h3 style={{ margin: "4px 0 0", fontSize: "clamp(1.35rem, 3.4vw, 1.9rem)", color: "#ffffff" }}>
                        {report.evaluation.verdict} ({report.evaluation.scoreOutOf5.toFixed(1)} / 5.0)
                      </h3>
                    </div>

                    <div className="grid-3" style={{ margin: 0, gap: 10 }}>
                      <div style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 14, border: "1px solid rgba(255,255,255,0.16)" }}>
                        <div style={{ fontSize: "0.74rem", color: "#9eb8ee" }}>Current Price</div>
                        <div className="tabular" style={{ fontSize: "1.25rem", fontWeight: 800, color: "#ffffff", marginTop: 4 }}>
                          {fmtPrice(report.asset.priceUsd)}
                        </div>
                      </div>
                      <div style={{ background: "rgba(29,78,216,0.28)", borderRadius: 12, padding: 14, border: "1.5px solid #60a5fa" }}>
                        <div style={{ fontSize: "0.74rem", color: "#93c5fd" }}>Reference Goal</div>
                        <div className="tabular" style={{ fontSize: "1.25rem", fontWeight: 800, color: "#ffffff", marginTop: 4 }}>
                          {fmtPrice(goalPrice)}
                        </div>
                      </div>
                      <div style={{ background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: 14, border: "1px solid rgba(255,255,255,0.16)" }}>
                        <div style={{ fontSize: "0.74rem", color: "#9eb8ee" }}>Wrong If Below</div>
                        <div className="tabular" style={{ fontSize: "1.25rem", fontWeight: 800, color: "#ffffff", marginTop: 4 }}>
                          {fmtPrice(wrongBelow)}
                        </div>
                      </div>
                    </div>

                    <div data-share-ignore="true" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                      {isMainPick && featuredForecast && (
                        <Link href={`/verify?id=${encodeURIComponent(featuredForecast.id)}`} className="btn btn-primary btn-sm">
                          <SolanaLogo size={13} />
                          <span>Verify Mainnet Proof</span>
                        </Link>
                      )}
                      <Link href="/scorecard" className="btn btn-sm" style={{ background: "rgba(255,255,255,0.12)", color: "#ffffff", borderColor: "rgba(255,255,255,0.35)" }}>
                        Track on Scorecard →
                      </Link>
                    </div>
                    <div style={{ fontSize: "0.76rem", color: "#9eb8ee" }}>{report.evaluation.disclaimer}</div>
                  </div>
                </div>
              </div>

              {/* Slide Deck Bottom Bar */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 24px",
                  borderTop: "1px solid rgba(255,255,255,0.14)",
                  fontSize: "0.78rem",
                  color: "#9eb8ee",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <CoinGeckoLogo size={14} />
                  <span>Data by CoinGecko API &amp; DefiLlama</span>
                </span>
                <strong className="tabular" style={{ color: "#ffffff" }}>
                  0{slideIdx + 1} / 0{totalSlides}
                </strong>
              </div>
            </div>

            {/* Slide Share & Download Bar (single slide OR all 6 slides at once!) */}
            <div className="card card-tint" style={{ display: "grid", gap: 12, padding: "16px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div className="stat-label">Export Slides (Slide 0{slideIdx + 1} / 0{totalSlides} or Full 6-Slide Deck)</div>
                  <span className="muted" style={{ fontSize: "0.82rem" }}>
                    Download all 6 slides at once, download this slide, or copy &amp; open X directly.
                  </span>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-navy"
                    disabled={batchProgress !== null && batchProgress.startsWith("Exporting")}
                    onClick={downloadAllSlides}
                  >
                    {batchProgress && batchProgress.startsWith("Exporting") ? batchProgress : "Download All 6 Slides (PNG)"}
                  </button>
                  <a
                    href={`https://x.com/intent/tweet?text=${encodeURIComponent(`${shareText} Read all 6 slides on Wissen: https://wissen-three.vercel.app/thesis`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm"
                  >
                    Share Full Thesis Link on X ↗
                  </a>
                </div>
              </div>
              {batchProgress && !batchProgress.startsWith("Exporting") && (
                <div style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--blue)" }}>{batchProgress}</div>
              )}
              <CardShareBar
                targetRef={deckRef}
                filename={`wissen-thesis-${report.asset.symbol.toLowerCase()}-slide-0${slideIdx + 1}.png`}
                shareText={`${shareText} (Slide 0${slideIdx + 1}/0${totalSlides} attached)`}
                backgroundColor="#0B1F4B"
              />
            </div>

            {/* Slide Navigation Controls */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {Array.from({ length: totalSlides }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Slide ${i + 1} of ${totalSlides}`}
                    onClick={() => setSlideIdx(i)}
                    style={{
                      width: slideIdx === i ? 28 : 10,
                      height: 10,
                      borderRadius: 999,
                      border: "1.5px solid var(--navy)",
                      background: slideIdx === i ? "var(--blue)" : "#ffffff",
                      cursor: "pointer",
                      padding: 0,
                      transition: "width 160ms ease",
                    }}
                  />
                ))}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn btn-sm" onClick={() => goSlide(slideIdx - 1)}>
                  ← Prev Slide
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => goSlide(slideIdx + 1)}>
                  Next Slide →
                </button>
              </div>
            </div>
          </section>

          {/* FULL WRITTEN 5-PILLAR BREAKDOWN UNDERNEATH */}
          <section style={{ display: "grid", gap: 16 }}>
            <div>
              <span className="pill">Full Breakdown</span>
              <h2 style={{ margin: "8px 0 0", fontSize: "clamp(1.35rem, 3.6vw, 1.8rem)", letterSpacing: "-0.03em" }}>
                How we reached this thesis
              </h2>
            </div>

            {report.evaluation.pillars.map((pillar) => (
              <article key={pillar.number} className="card" style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="pill pill-navy">Pillar {pillar.number}</span>
                  <PillarPill status={pillar.status} />
                </div>
                <div>
                  <h3 style={{ margin: "0 0 2px", fontSize: "1.2rem", letterSpacing: "-0.02em" }}>
                    {pillar.title}
                  </h3>
                  <p className="muted" style={{ margin: 0, fontSize: "0.86rem", fontWeight: 600 }}>
                    {pillar.plainQuestion}
                  </p>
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
                      <div className="tabular" style={{ fontSize: "1.02rem", fontWeight: 800, marginTop: 4, color: "var(--navy)" }}>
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

      {/* Weekly Watchlist (rotates each week with the leading Solana sector) */}
      <section className="card card-tint" style={{ display: "grid", gap: 12 }}>
        <div>
          <div className="stat-label">Also Covered in This Week&apos;s Watchlist (Rotates Weekly)</div>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.86rem" }}>
            Each week this watchlist updates alongside Solana&apos;s leading sector. Tap any coin or tokenized stock
            below to view its 6-slide thesis deck.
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
