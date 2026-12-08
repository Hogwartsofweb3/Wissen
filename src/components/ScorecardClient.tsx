"use client";

import Link from "next/link";
import { useState } from "react";
import type { ForecastRecord, ForecastStatus } from "@/lib/forecasts/schema";
import type { ScorecardSummary } from "@/lib/forecasts/store";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 100
    ? `$${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
    : n >= 1
      ? `$${n.toFixed(3)}`
      : `$${n.toPrecision(4)}`;

const fmtPct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
const fmtPp = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}pp`;

function StatusPill({ status }: { status: ForecastStatus }) {
  if (status === "Hit") {
    return (
      <span className="status-badge status-hit" aria-label="Status: Hit">
        <span>✓</span>
        <span>Hit</span>
      </span>
    );
  }
  if (status === "Miss") {
    return (
      <span className="status-badge status-miss" aria-label="Status: Miss">
        <span>✕</span>
        <span>Miss</span>
      </span>
    );
  }
  return (
    <span className="status-badge status-open" aria-label="Status: Open">
      <span>◷</span>
      <span>Open</span>
    </span>
  );
}

export function ScorecardClient({
  forecasts,
  summary,
}: {
  forecasts: ForecastRecord[];
  summary: ScorecardSummary;
}) {
  const [filterStatus, setFilterStatus] = useState<"All" | ForecastStatus>("All");
  const [filterKind, setFilterKind] = useState<"all" | "token" | "sector">("all");

  const visible = forecasts.filter((r) => {
    const st = r.score?.status ?? "Open";
    if (filterStatus !== "All" && st !== filterStatus) return false;
    if (filterKind !== "all" && r.payload.kind !== filterKind) return false;
    return true;
  });

  return (
    <div>
      {/* Bento summary strip */}
      <section className="bento-4" aria-label="Scorecard summary">
        <div className="card card-navy">
          <div className="stat-label" style={{ color: "#9eb8ee" }}>
            Hit Rate (Finalized)
          </div>
          <div className="stat-value tabular">
            {summary.hitRatePct === null ? "Pending" : `${summary.hitRatePct.toFixed(1)}%`}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            {summary.hits} Hit · {summary.misses} Miss · {summary.open} Open
          </p>
        </div>

        <div className="card">
          <div className="stat-label">Logged Forecasts</div>
          <div className="stat-value tabular">{summary.total}</div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            Immutable canonical JSON records
          </p>
        </div>

        <div className="card card-tint">
          <div className="stat-label">Solana Memo Stamps</div>
          <div className="stat-value tabular">
            {summary.stamped} / {summary.total}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            Cryptographically verifiable on-chain
          </p>
        </div>

        <div className="card">
          <div className="stat-label">Rule 5 Guarantee</div>
          <div className="stat-value" style={{ fontSize: "1.3rem", marginTop: 10 }}>
            Never edited.
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            Only scored against fresh CoinGecko data
          </p>
        </div>
      </section>

      {/* Filter bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          margin: "24px 0 18px",
        }}
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {(["All", "Hit", "Miss", "Open"] as const).map((st) => (
            <button
              key={st}
              type="button"
              className={`btn btn-sm${filterStatus === st ? " btn-navy" : ""}`}
              onClick={() => setFilterStatus(st)}
            >
              {st}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {(
            [
              ["all", "All types"],
              ["token", "Token theses"],
              ["sector", "Sector calls"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`btn btn-sm${filterKind === k ? " btn-primary" : ""}`}
              onClick={() => setFilterKind(k)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Forecast list */}
      {visible.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "40px 24px" }}>
          <h3 style={{ margin: "0 0 8px" }}>No forecasts match this filter yet.</h3>
          <p className="muted" style={{ margin: 0 }}>
            Forecasts appear here as soon as they are logged and stamped on Solana.
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 20 }}>
          {visible.map((rec) => {
            const st = rec.score?.status ?? "Open";
            const p = rec.payload;
            return (
              <article key={rec.id} className="card card-lift">
                {/* Header row */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <StatusPill status={st} />
                    <span className="pill">{p.sector}</span>
                    <span className="pill pill-blue">{p.kind === "token" ? "Token Thesis" : "Sector Rotation Call"}</span>
                    <span className="mono muted" style={{ fontSize: "0.78rem" }}>
                      {rec.id}
                    </span>
                  </div>

                  {rec.stamp ? (
                    <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} style={{ textDecoration: "none" }}>
                      <span className="solana-stamp">
                        <span>◆</span>
                        <span>Verified on Solana ({rec.stamp.cluster})</span>
                      </span>
                    </Link>
                  ) : (
                    <span className="pill">Unstamped draft</span>
                  )}
                </div>

                {/* Title & levels */}
                {p.kind === "token" ? (
                  <div style={{ marginTop: 16 }}>
                    <h2 style={{ margin: "0 0 6px", fontSize: "1.45rem", letterSpacing: "-0.02em" }}>
                      {p.tokenName} ({p.symbol.toUpperCase()}){" "}
                      <span className="muted" style={{ fontWeight: 500, fontSize: "1rem" }}>
                        · {p.direction} thesis · {p.horizonDays}d horizon
                      </span>
                    </h2>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                        gap: 12,
                        margin: "16px 0",
                      }}
                    >
                      <div className="code-box">
                        <div className="stat-label">Entry Price</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, marginTop: 4 }}>
                          {fmtUsd(p.entryPriceUsd)}
                        </div>
                      </div>
                      <div className="code-box">
                        <div className="stat-label">Target</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, marginTop: 4, color: "var(--blue)" }}>
                          {fmtUsd(p.targetPriceUsd)}
                        </div>
                      </div>
                      <div className="code-box">
                        <div className="stat-label">Invalidation</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, marginTop: 4 }}>
                          {fmtUsd(p.invalidationPriceUsd)}
                        </div>
                      </div>
                      <div className="code-box">
                        <div className="stat-label">Latest Scored</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, marginTop: 4 }}>
                          {rec.score?.currentPriceUsd ? fmtUsd(rec.score.currentPriceUsd) : "—"}
                          {rec.score?.returnPct !== undefined && (
                            <span style={{ fontSize: "0.82rem", marginLeft: 6, color: "var(--blue)" }}>
                              ({fmtPct(rec.score.returnPct)})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid" style={{ margin: "12px 0" }}>
                      <div>
                        <div className="stat-label">Bull Case</div>
                        <p style={{ margin: "6px 0 0", lineHeight: 1.55 }}>{p.bullCase}</p>
                      </div>
                      <div>
                        <div className="stat-label">Bear Case</div>
                        <p style={{ margin: "6px 0 0", lineHeight: 1.55 }}>{p.bearCase}</p>
                      </div>
                    </div>

                    {p.riskFlags.length > 0 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                        <span className="stat-label" style={{ alignSelf: "center", marginRight: 4 }}>
                          Risk flags:
                        </span>
                        {p.riskFlags.map((flag) => (
                          <span key={flag} className="pill">
                            {flag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ marginTop: 16 }}>
                    <h2 style={{ margin: "0 0 6px", fontSize: "1.45rem", letterSpacing: "-0.02em" }}>
                      {p.sector} sector {p.expectedDirection === "gain" ? "market-share expansion" : "market-share contraction"}{" "}
                      <span className="muted" style={{ fontWeight: 500, fontSize: "1rem" }}>
                        · {p.horizonDays}d horizon
                      </span>
                    </h2>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                        gap: 12,
                        margin: "16px 0",
                      }}
                    >
                      <div className="code-box">
                        <div className="stat-label">Baseline Share</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, marginTop: 4 }}>
                          {p.baselineSharePct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="code-box">
                        <div className="stat-label">Target Delta</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, marginTop: 4, color: "var(--blue)" }}>
                          {fmtPp(p.targetDeltaPp)}
                        </div>
                      </div>
                      <div className="code-box">
                        <div className="stat-label">Latest Delta</div>
                        <div className="tabular" style={{ fontSize: "1.15rem", fontWeight: 800, marginTop: 4 }}>
                          {rec.score?.actualDeltaPp !== undefined ? fmtPp(rec.score.actualDeltaPp) : "—"}
                        </div>
                      </div>
                    </div>

                    <p style={{ margin: "10px 0 4px", lineHeight: 1.55 }}>{p.rationale}</p>
                    <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
                      <strong>Invalidation:</strong> {p.invalidationNote}
                    </p>
                  </div>
                )}

                {/* Grading rationale + proof links + click-to-source */}
                <div
                  style={{
                    marginTop: 16,
                    paddingTop: 14,
                    borderTop: "1.5px solid rgba(11, 31, 75, 0.16)",
                    display: "grid",
                    gap: 10,
                  }}
                >
                  {rec.score && (
                    <p style={{ margin: 0, fontSize: "0.9rem" }}>
                      <strong>Grading note:</strong> {rec.score.reason}
                    </p>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <div className="mono muted" style={{ fontSize: "0.76rem" }}>
                      SHA-256: {rec.hash.slice(0, 16)}…{rec.hash.slice(-8)} · Logged{" "}
                      {new Date(p.createdAt).toISOString().slice(0, 10)} · Expires{" "}
                      {new Date(p.expiresAt).toISOString().slice(0, 10)}
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} className="btn btn-sm">
                        Verify hash &amp; Memo →
                      </Link>
                      {rec.stamp && (
                        <a
                          href={rec.stamp.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm btn-primary"
                        >
                          Solana Explorer ↗
                        </a>
                      )}
                    </div>
                  </div>

                  <SourceDrilldown
                    label="Inspect data sources"
                    sources={[...p.sources, ...(rec.score?.sources ?? [])]}
                    note="Entry levels and grading checks are computed strictly in code from CoinGecko responses."
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
