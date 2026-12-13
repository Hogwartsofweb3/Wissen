"use client";

import { useRef, useState } from "react";
import type { SectorRotation } from "@/lib/rotation/compute";
import type { SourceRef } from "@/lib/forecasts/schema";
import { CardShareBar } from "./CardShareBar";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPp = (n: number | null) => (n === null ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}pp`);

function SectorSparkline({ points, positive }: { points: number[]; positive: boolean }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 0.01;
  const W = 58;
  const H = 18;
  const coords = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * (W - 4) + 2;
      const y = H - 2 - ((v - min) / span) * (H - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const stroke = positive ? "#1D4ED8" : "#0B1F4B";
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-label="7-day market share trend" style={{ display: "block", flexShrink: 0 }}>
      <polyline fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={coords} />
    </svg>
  );
}

export function RotationChart({
  sectors,
  leader,
  trackedMcapNowUsd,
  trackedMcap7dUsd,
  tokenCount,
  sources,
}: {
  sectors: SectorRotation[];
  leader: string | null;
  trackedMcapNowUsd: number;
  trackedMcap7dUsd: number;
  tokenCount: number;
  sources: SourceRef[];
}) {
  const [mode, setMode] = useState<"overall" | "exLargest">("overall");
  const chartRef = useRef<HTMLElement>(null);

  const values = sectors.map((s) => (mode === "overall" ? s.deltaPp : (s.deltaExLargestPp ?? 0)));
  const maxAbs = Math.max(0.5, ...values.map((v) => Math.abs(v)));
  const leaderRow = sectors.find((s) => s.sector === leader);
  const shareText = `Wissen Solana 7-Day Market Share Data: ${leader ?? "Leading sector"} leads this week (${leaderRow ? fmtPp(leaderRow.deltaPp) : ""}) across ${tokenCount} liquid Solana coins (${fmtUsd(trackedMcapNowUsd)} tracked). Full chart card attached. Data by CoinGecko API @coingecko_api @superteam`;

  return (
    <section ref={chartRef} className="card" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header + Concentration Check toggle */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
        <div>
          <span className="pill pill-blue">Lead Module · Solana Sector Rotation</span>
          <h2 style={{ margin: "10px 0 4px", fontSize: "clamp(1.35rem, 4vw, 1.65rem)", letterSpacing: "-0.03em" }}>
            7-Day Market-Share Rotation Data
          </h2>
          <p className="muted tabular" style={{ margin: 0, fontSize: "0.88rem" }}>
            {tokenCount} qualified Solana tokens · Tracked cap {fmtUsd(trackedMcapNowUsd)} (was {fmtUsd(trackedMcap7dUsd)}) ·
            Leader: <strong style={{ color: "var(--navy)" }}>{leader ?? "None"}</strong>
          </p>
        </div>

        <div data-share-ignore="true" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn btn-sm${mode === "overall" ? " btn-navy" : ""}`}
            onClick={() => setMode("overall")}
          >
            Overall Data
          </button>
          <button
            type="button"
            className={`btn btn-sm${mode === "exLargest" ? " btn-primary" : ""}`}
            onClick={() => setMode("exLargest")}
          >
            Ex-Largest Check
          </button>
        </div>
      </div>

      {/* Diverging bar chart: stacks cleanly on mobile so bars stay 100% wide */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {sectors.map((s) => {
          const val = mode === "overall" ? s.deltaPp : s.deltaExLargestPp;
          const pctWidth = val === null ? 0 : Math.min(100, (Math.abs(val) / maxAbs) * 100);
          const pos = (val ?? 0) >= 0;
          const isLeader = s.sector === leader;

          return (
            <div
              key={s.sector}
              className="rot-row"
              style={{
                border: isLeader ? "1.75px solid var(--blue)" : "1.5px solid rgba(11, 31, 75, 0.16)",
                background: isLeader ? "var(--blue-tint)" : "var(--paper)",
              }}
            >
              <div className="rot-meta">
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <strong>{s.sector}</strong>
                  {isLeader && (
                    <span className="pill pill-navy" style={{ fontSize: "0.66rem", padding: "1px 7px" }}>
                      Leader
                    </span>
                  )}
                  {s.momentumLabel && (
                    <span
                      className={`pill ${s.momentumLabel === "Accelerating" ? "pill-blue" : ""}`}
                      style={{ fontSize: "0.64rem", padding: "1px 7px" }}
                      title={
                        s.momentum48hPp !== undefined && s.momentum48hPp !== null
                          ? `Last 48h share move: ${fmtPp(s.momentum48hPp)}`
                          : "48h velocity"
                      }
                    >
                      {s.momentumLabel}
                    </span>
                  )}
                  {s.thin && (
                    <span className="pill" style={{ fontSize: "0.66rem", padding: "1px 7px" }}>
                      Thin
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
                  <span className="muted tabular" style={{ fontSize: "0.75rem" }}>
                    {s.tokenCount} tokens · {s.shareNowPct.toFixed(1)}% share
                  </span>
                  {s.trend7dPct && s.trend7dPct.length >= 2 && (
                    <SectorSparkline points={s.trend7dPct} positive={pos} />
                  )}
                </div>
              </div>

              {/* Center-zero diverging track */}
              <div
                className="rot-bar"
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 2px 1fr",
                  alignItems: "center",
                  height: 26,
                  background: "#ffffff",
                  border: "1.5px solid var(--navy)",
                  borderRadius: 8,
                  overflow: "hidden",
                }}
                aria-label={`${s.sector} delta ${fmtPp(val)}`}
              >
                <div style={{ display: "flex", justifyContent: "flex-end", height: "100%" }}>
                  {val !== null && !pos && (
                    <div
                      style={{
                        width: `${pctWidth}%`,
                        height: "100%",
                        background: "var(--navy)",
                        transition: "width 240ms ease",
                      }}
                    />
                  )}
                </div>

                <div style={{ width: 2, height: "100%", background: "var(--navy)" }} />

                <div style={{ display: "flex", justifyContent: "flex-start", height: "100%" }}>
                  {val !== null && pos && (
                    <div
                      style={{
                        width: `${pctWidth}%`,
                        height: "100%",
                        background: "var(--blue)",
                        transition: "width 240ms ease",
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="rot-delta tabular" style={{ fontWeight: 800, fontSize: "0.95rem" }}>
                {val === null ? (
                  <span className="muted">n/a</span>
                ) : (
                  <span style={{ color: pos ? "var(--blue)" : "var(--navy)" }}>
                    {pos ? "▲ " : "▼ "}
                    {fmtPp(val)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop full metrics table */}
      <div className="desktop-table">
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
          <thead>
            <tr style={{ borderBottom: "1.75px solid var(--navy)", textAlign: "left" }}>
              <th style={{ padding: "8px 6px" }}>Sector</th>
              <th style={{ padding: "8px 6px" }}>MCap</th>
              <th style={{ padding: "8px 6px" }}>Share (Was)</th>
              <th style={{ padding: "8px 6px" }}>Delta</th>
              <th style={{ padding: "8px 6px" }}>Ex-Largest</th>
              <th style={{ padding: "8px 6px" }}>EW Index</th>
              <th style={{ padding: "8px 6px" }}>Median</th>
              <th style={{ padding: "8px 6px" }}>Breadth Up</th>
              <th style={{ padding: "8px 6px" }}>Largest Token</th>
            </tr>
          </thead>
          <tbody>
            {sectors.map((s) => (
              <tr key={s.sector} style={{ borderBottom: "1px solid rgba(11, 31, 75, 0.14)" }}>
                <td style={{ padding: "9px 6px", fontWeight: 700 }}>
                  {s.sector} <span className="muted tabular">({s.tokenCount})</span>
                </td>
                <td className="tabular" style={{ padding: "9px 6px" }}>
                  {fmtUsd(s.mcapNowUsd)}
                </td>
                <td className="tabular" style={{ padding: "9px 6px" }}>
                  {s.shareNowPct.toFixed(1)}% <span className="muted">({s.shareThenPct.toFixed(1)}%)</span>
                </td>
                <td className="tabular" style={{ padding: "9px 6px", fontWeight: 800, color: s.deltaPp >= 0 ? "var(--blue)" : "var(--navy)" }}>
                  {fmtPp(s.deltaPp)}
                </td>
                <td className="tabular" style={{ padding: "9px 6px", fontWeight: 600 }}>
                  {fmtPp(s.deltaExLargestPp)}
                </td>
                <td className="tabular" style={{ padding: "9px 6px" }}>
                  {s.indexEqualWeightPct >= 0 ? "+" : ""}
                  {s.indexEqualWeightPct.toFixed(1)}%
                </td>
                <td className="tabular" style={{ padding: "9px 6px" }}>
                  {s.indexMedianPct >= 0 ? "+" : ""}
                  {s.indexMedianPct.toFixed(1)}%
                </td>
                <td className="tabular" style={{ padding: "9px 6px" }}>
                  {Math.round(s.breadthUpPct)}%
                </td>
                <td style={{ padding: "9px 6px" }}>
                  {s.largest ? (
                    <span>
                      <strong>{s.largest.symbol.toUpperCase()}</strong>{" "}
                      <span className="muted tabular">({s.largest.shareOfSectorPct.toFixed(0)}%)</span>
                    </span>
                  ) : (
                    "n/a"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile compact scale & concentration breakdown cards */}
      <div className="mobile-cards">
        {sectors.map((s) => (
          <div key={`m-${s.sector}`} className="code-box" style={{ display: "grid", gap: 6, fontFamily: "inherit" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>
                {s.sector} ({s.tokenCount})
              </strong>
              <span className="tabular" style={{ fontWeight: 800, color: s.deltaPp >= 0 ? "var(--blue)" : "var(--navy)" }}>
                {fmtPp(s.deltaPp)}
              </span>
            </div>
            <div className="tabular muted" style={{ fontSize: "0.78rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              <span>MCap: {fmtUsd(s.mcapNowUsd)}</span>
              <span>Ex-Largest: {fmtPp(s.deltaExLargestPp)}</span>
              <span>EW Index: {s.indexEqualWeightPct >= 0 ? "+" : ""}{s.indexEqualWeightPct.toFixed(1)}%</span>
              <span>Breadth Up: {Math.round(s.breadthUpPct)}%</span>
            </div>
          </div>
        ))}
      </div>

      <CardShareBar
        targetRef={chartRef}
        filename="wissen-solana-7d-market-share-data.png"
        shareText={shareText}
        backgroundColor="#ffffff"
      />

      <div data-share-ignore="true">
        <SourceDrilldown
          label="Inspect CoinGecko endpoints behind this 7-day market share data"
          sources={sources}
          note="Rule: one primary sector per token (priority order from config.ts). Baseline is fetched on demand from /coins/{id}/market_chart."
        />
      </div>
    </section>
  );
}
