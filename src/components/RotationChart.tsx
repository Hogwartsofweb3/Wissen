"use client";

import { useState } from "react";
import type { SectorRotation } from "@/lib/rotation/compute";
import type { SourceRef } from "@/lib/forecasts/schema";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPp = (n: number | null) => (n === null ? "n/a" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}pp`);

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

  const values = sectors.map((s) => (mode === "overall" ? s.deltaPp : (s.deltaExLargestPp ?? 0)));
  const maxAbs = Math.max(0.5, ...values.map((v) => Math.abs(v)));

  return (
    <section className="card" style={{ display: "grid", gap: 20 }}>
      {/* Header + Concentration Check toggle */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 14 }}>
        <div>
          <span className="pill pill-blue">Lead Module · Narrative Rotation Tracker</span>
          <h2 style={{ margin: "10px 0 4px", fontSize: "1.65rem", letterSpacing: "-0.03em" }}>
            7-Day Market-Share Rotation Delta
          </h2>
          <p className="muted tabular" style={{ margin: 0, fontSize: "0.9rem" }}>
            {tokenCount} qualified Solana tokens · Tracked cap {fmtUsd(trackedMcapNowUsd)} (was {fmtUsd(trackedMcap7dUsd)}) ·
            Leader: <strong style={{ color: "var(--navy)" }}>{leader ?? "None"}</strong>
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className={`btn btn-sm${mode === "overall" ? " btn-navy" : ""}`}
            onClick={() => setMode("overall")}
          >
            Overall Delta
          </button>
          <button
            type="button"
            className={`btn btn-sm${mode === "exLargest" ? " btn-primary" : ""}`}
            onClick={() => setMode("exLargest")}
          >
            Ex-Largest Token (Concentration Check)
          </button>
        </div>
      </div>

      {/* Diverging bar chart (blue = expansion, navy = contraction; zero red/green reliance) */}
      <div style={{ display: "grid", gap: 12 }}>
        {sectors.map((s) => {
          const val = mode === "overall" ? s.deltaPp : s.deltaExLargestPp;
          const pctWidth = val === null ? 0 : Math.min(100, (Math.abs(val) / maxAbs) * 100);
          const pos = (val ?? 0) >= 0;
          const isLeader = s.sector === leader;

          return (
            <div
              key={s.sector}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(125px, 165px) 1fr minmax(92px, 115px)",
                alignItems: "center",
                gap: 12,
                padding: "10px 12px",
                borderRadius: 12,
                border: isLeader ? "1.75px solid var(--blue)" : "1.5px solid rgba(11, 31, 75, 0.16)",
                background: isLeader ? "var(--blue-tint)" : "var(--paper)",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <strong>{s.sector}</strong>
                  {isLeader && (
                    <span className="pill pill-navy" style={{ fontSize: "0.66rem", padding: "1px 7px" }}>
                      Leader
                    </span>
                  )}
                  {s.thin && (
                    <span className="pill" style={{ fontSize: "0.66rem", padding: "1px 7px" }}>
                      Thin
                    </span>
                  )}
                </div>
                <div className="muted tabular" style={{ fontSize: "0.75rem", marginTop: 2 }}>
                  {s.tokenCount} tokens · {s.shareNowPct.toFixed(1)}% share
                </div>
              </div>

              {/* Center-zero diverging track */}
              <div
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
                {/* Negative half (right-aligned toward center line) */}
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

                {/* Zero axis */}
                <div style={{ width: 2, height: "100%", background: "var(--navy)" }} />

                {/* Positive half (left-aligned from center line) */}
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

              <div className="tabular" style={{ textAlign: "right", fontWeight: 800, fontSize: "0.95rem" }}>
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

      {/* Full data table including Concentration Check & Scale Check */}
      <div style={{ overflowX: "auto" }}>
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
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SourceDrilldown
        label="Inspect CoinGecko endpoints behind every Rotation Delta number"
        sources={sources}
        note="Rule: one primary sector per token (priority order from config.ts). Baseline is fetched on demand from /coins/{id}/market_chart."
      />
    </section>
  );
}
