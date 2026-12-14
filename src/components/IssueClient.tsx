"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProtocolComparisonResult } from "@/lib/modules/comparison";
import type { RotationResult } from "@/lib/rotation/build";
import type { InvestmentThesisReport } from "@/lib/thesis/build";
import type { WeeklyPickDecision } from "@/lib/thesis/schedule";
import type { DraftRecord } from "@/lib/writing/drafts";
import { SolanaLogo } from "./BrandLogos";
import { RotationChart } from "./RotationChart";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

export function IssueClient({
  initialRotation,
  initialComparison,
  weeklyNote,
  weeklyPick,
  weeklyReport,
}: {
  initialRotation: RotationResult | null;
  initialComparison: ProtocolComparisonResult | null;
  weeklyNote: DraftRecord | null;
  weeklyPick: WeeklyPickDecision;
  weeklyReport: InvestmentThesisReport | null;
}) {
  const [rotation, setRotation] = useState<RotationResult | null>(initialRotation);
  const [comparison, setComparison] = useState<ProtocolComparisonResult | null>(initialComparison);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadLive(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/issue${refresh ? "?refresh=1" : ""}`);
      const text = await res.text();
      let json: { rotation?: RotationResult; comparison?: ProtocolComparisonResult; error?: string };
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error("CoinGecko took a little longer than usual to respond. Click Load Live Weekly Rotation to try again.");
      }
      if (!res.ok) throw new Error(json.error || `Request failed (HTTP ${res.status})`);
      if (json.rotation) setRotation(json.rotation);
      if (json.comparison) setComparison(json.comparison);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load live weekly rotation");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialRotation) {
      void loadLive(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {/* Rotation Delta Chart */}
      {rotation ? (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn-sm" onClick={() => loadLive(true)} disabled={loading}>
              {loading ? "Refreshing live data…" : "Refresh Live Rotation"}
            </button>
          </div>
          <RotationChart
            sectors={rotation.report.sectors}
            leader={rotation.report.leader}
            trackedMcapNowUsd={rotation.report.trackedMcapNowUsd}
            trackedMcap7dUsd={rotation.report.trackedMcap7dUsd}
            tokenCount={rotation.report.tokenCount}
            sources={rotation.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
          />
        </div>
      ) : (
        <div className="card" style={{ display: "grid", gap: 12 }}>
          <span className="pill pill-blue" style={{ justifySelf: "start" }}>
            Live CoinGecko Feed
          </span>
          <h3 style={{ margin: 0 }}>Load this week&apos;s live Solana sector chart</h3>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            Wissen fetches fresh market share data directly from CoinGecko instead of storing stale tables. Click below
            to pull the latest 7-day sector rotation chart and Top 3 protocol comparison (takes ~15 seconds).
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={() => loadLive(false)} disabled={loading}>
              {loading ? "Fetching live Solana sectors…" : "Load Live Weekly Rotation"}
            </button>
          </div>
          {error && (
            <div className="code-box" role="alert">
              <strong>Could not load:</strong> {error}
            </div>
          )}
        </div>
      )}

      {/* Weekly Summary Note */}
      {weeklyNote && (
        <section className="card" style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <span className="pill">Weekly Plain-English Summary</span>
              <h2 style={{ margin: "8px 0 0", fontSize: "1.4rem" }}>{weeklyNote.title}</h2>
            </div>

            <Link href="/verify" className="btn btn-sm btn-primary">
              Verify &amp; Share →
            </Link>
          </div>

          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.65, fontSize: "0.96rem" }}>{weeklyNote.body}</div>
          <SourceDrilldown label="See the CoinGecko data behind this summary" sources={weeklyNote.sources} />
        </section>
      )}

      {/* Protocol Comparison */}
      <section className="card" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill pill-blue">Top 3 Comparison</span>
            <h2 style={{ margin: "8px 0 4px", fontSize: "1.4rem" }}>
              Top 3 coins in {comparison?.winningSector ?? rotation?.report.leader ?? "this week's leading sector"}
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
              Side-by-side look at size, 7-day price move, Solana liquidity, top-10 holder share, and safety checks.
            </p>
          </div>
          {comparison && (
            <span className="pill pill-navy tabular">
              Sector Change: {comparison.sectorDeltaPp >= 0 ? "+" : ""}
              {comparison.sectorDeltaPp.toFixed(2)}pp
            </span>
          )}
        </div>

        {comparison && comparison.protocols.length > 0 ? (
          <>
            <div className="desktop-table">
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1.75px solid var(--navy)", textAlign: "left" }}>
                    <th style={{ padding: "8px 6px" }}>#</th>
                    <th style={{ padding: "8px 6px" }}>Coin</th>
                    <th style={{ padding: "8px 6px" }}>Market Cap</th>
                    <th style={{ padding: "8px 6px" }}>Sector Share</th>
                    <th style={{ padding: "8px 6px" }}>7d Move</th>
                    <th style={{ padding: "8px 6px" }}>Solana Liquidity</th>
                    <th style={{ padding: "8px 6px" }}>Top-10 Holders</th>
                    <th style={{ padding: "8px 6px" }}>Safety Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.protocols.map((p) => (
                    <tr key={p.id} style={{ borderBottom: "1px solid rgba(11, 31, 75, 0.14)" }}>
                      <td className="tabular muted" style={{ padding: "10px 6px", fontWeight: 700 }}>
                        {p.rank}
                      </td>
                      <td style={{ padding: "10px 6px" }}>
                        <strong>{p.symbol.toUpperCase()}</strong>{" "}
                        <span className="muted" style={{ fontSize: "0.82rem" }}>
                          {p.name}
                        </span>
                      </td>
                      <td className="tabular" style={{ padding: "10px 6px", fontWeight: 700 }}>
                        {fmtUsd(p.marketCapUsd)}
                      </td>
                      <td className="tabular" style={{ padding: "10px 6px" }}>
                        {p.shareOfSectorPct.toFixed(1)}%
                      </td>
                      <td className="tabular" style={{ padding: "10px 6px", fontWeight: 700, color: p.change7dPct >= 0 ? "var(--blue)" : "var(--navy)" }}>
                        {p.change7dPct >= 0 ? "▲ +" : "▼ "}
                        {p.change7dPct.toFixed(1)}%
                      </td>
                      <td className="tabular" style={{ padding: "10px 6px" }}>
                        {fmtUsd(p.solanaLiquidityUsd)}{" "}
                        <span className="muted">({p.liquidityToMcapPct.toFixed(2)}%)</span>
                      </td>
                      <td className="tabular" style={{ padding: "10px 6px" }}>
                        {p.security.top10HoldersPct !== null ? `${p.security.top10HoldersPct.toFixed(1)}%` : "n/a"}
                      </td>
                      <td style={{ padding: "10px 6px", fontSize: "0.8rem" }}>
                        {p.security.riskFlags.join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards">
              {comparison.protocols.map((p) => (
                <div key={`mp-${p.id}`} className="code-box" style={{ display: "grid", gap: 8, fontFamily: "inherit" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>
                      #{p.rank} {p.symbol.toUpperCase()}{" "}
                      <span className="muted" style={{ fontWeight: 500, fontSize: "0.82rem" }}>
                        {p.name}
                      </span>
                    </strong>
                    <span className="tabular" style={{ fontWeight: 800, color: p.change7dPct >= 0 ? "var(--blue)" : "var(--navy)" }}>
                      {p.change7dPct >= 0 ? "▲ +" : "▼ "}
                      {p.change7dPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="tabular muted" style={{ fontSize: "0.78rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                    <span>Market Cap: {fmtUsd(p.marketCapUsd)}</span>
                    <span>Sector Share: {p.shareOfSectorPct.toFixed(1)}%</span>
                    <span>Solana Liq: {fmtUsd(p.solanaLiquidityUsd)}</span>
                    <span>Top-10: {p.security.top10HoldersPct !== null ? `${p.security.top10HoldersPct.toFixed(1)}%` : "n/a"}</span>
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "var(--navy)" }}>{p.security.riskFlags.join(" · ")}</div>
                </div>
              ))}
            </div>
            <SourceDrilldown
              label="See CoinGecko data sources"
              sources={comparison.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
            />
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Click &ldquo;Load Live Weekly Rotation&rdquo; above to pull the latest Top 3 comparison.
          </p>
        )}
      </section>

      {/* This Week's Live Investment Thesis Callout (auto-rotates every Monday 00:00 UTC) */}
      <section className="card card-navy" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div className="stat-label" style={{ color: "#9eb8ee" }}>
              This Week&apos;s Focus Idea · {weeklyPick.weekKey} (Refreshes Mondays 00:00 UTC)
            </div>
            <h2 style={{ margin: "6px 0 0", fontSize: "1.45rem", color: "#ffffff" }}>
              {weeklyPick.name} ({weeklyPick.symbol.toUpperCase()})
              {weeklyReport ? ` · ${weeklyReport.asset.sector}` : ""}
            </h2>
          </div>
          <span className="solana-stamp">
            <SolanaLogo size={13} />
            <span>
              {weeklyPick.decision === "retained_high_conviction" ? "High Conviction (4/4)" : "New Weekly Pick"}
            </span>
          </span>
        </div>

        {weeklyReport ? (
          <>
            <p style={{ margin: 0, lineHeight: 1.6 }} className="tabular">
              <strong>Live price:</strong> {fmtPrice(weeklyReport.asset.priceUsd)} · <strong>Reference goal:</strong>{" "}
              {fmtPrice(weeklyReport.evaluation.targetReferencePriceUsd)} · <strong>Wrong if below:</strong>{" "}
              {fmtPrice(weeklyReport.evaluation.invalidationPriceUsd)} · <strong>Rating:</strong>{" "}
              {weeklyReport.evaluation.verdict} ({weeklyReport.evaluation.scoreOutOf5.toFixed(1)}/5)
            </p>
            <p style={{ margin: 0, lineHeight: 1.55, color: "#c5d3f0" }}>{weeklyReport.evaluation.bullCase}</p>
          </>
        ) : (
          <p style={{ margin: 0, lineHeight: 1.55, color: "#c5d3f0" }}>{weeklyPick.rationale}</p>
        )}

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/thesis" className="btn btn-primary btn-sm">
            Open 6-Slide Thesis Deck →
          </Link>
          <Link href="/scorecard" className="btn btn-sm">
            Track Open Calls on Scorecard
          </Link>
        </div>
      </section>
    </div>
  );
}
