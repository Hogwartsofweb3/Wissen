"use client";

import { useState } from "react";
import type { GainerCandidate, GainersLosersReport } from "@/lib/gainers/compute";
import type { SourceSummary } from "@/lib/coingecko/sources";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

function MoveBadge({ pct }: { pct: number }) {
  const up = pct >= 0;
  return (
    <span className={`status-badge ${up ? "status-hit" : "status-miss"} tabular`} style={{ fontSize: "0.76rem" }}>
      <span>{up ? "▲" : "▼"}</span>
      <span>
        {up ? "+" : ""}
        {pct.toFixed(2)}%
      </span>
    </span>
  );
}

function LeaderboardTable({
  title,
  subtitle,
  rows,
  sources,
}: {
  title: string;
  subtitle: string;
  rows: GainerCandidate[];
  sources: { endpoint: string; fetchedAt: string }[];
}) {
  return (
    <section className="card" style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ margin: "0 0 4px", fontSize: "1.35rem", letterSpacing: "-0.02em" }}>{title}</h2>
          <p className="muted" style={{ margin: 0, fontSize: "0.86rem" }}>
            {subtitle}
          </p>
        </div>
        <span className="pill">{rows.length} tokens</span>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
          <thead>
            <tr style={{ borderBottom: "1.75px solid var(--navy)", textAlign: "left" }}>
              <th style={{ padding: "8px 6px" }}>#</th>
              <th style={{ padding: "8px 6px" }}>Token</th>
              <th style={{ padding: "8px 6px" }}>Sector</th>
              <th style={{ padding: "8px 6px" }}>Price</th>
              <th style={{ padding: "8px 6px" }}>7d Move</th>
              <th style={{ padding: "8px 6px" }}>Market Cap</th>
              <th style={{ padding: "8px 6px" }}>Solana Liq</th>
              <th style={{ padding: "8px 6px" }}>Pool Age</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} style={{ borderBottom: "1px solid rgba(11, 31, 75, 0.14)" }}>
                <td className="tabular muted" style={{ padding: "10px 6px", fontWeight: 700 }}>
                  {i + 1}
                </td>
                <td style={{ padding: "10px 6px" }}>
                  <strong>{r.symbol.toUpperCase()}</strong>{" "}
                  <span className="muted" style={{ fontSize: "0.82rem" }}>
                    {r.name}
                  </span>
                </td>
                <td style={{ padding: "10px 6px" }}>
                  <span className="pill" style={{ fontSize: "0.72rem", padding: "2px 9px" }}>
                    {r.sector}
                  </span>
                </td>
                <td className="tabular" style={{ padding: "10px 6px", fontWeight: 600 }}>
                  {fmtPrice(r.priceUsd)}
                </td>
                <td style={{ padding: "10px 6px" }}>
                  <MoveBadge pct={r.change7dPct} />
                </td>
                <td className="tabular" style={{ padding: "10px 6px" }}>
                  {fmtUsd(r.marketCapUsd)}
                </td>
                <td className="tabular" style={{ padding: "10px 6px" }}>
                  {fmtUsd(r.solanaLiquidityUsd)}
                </td>
                <td className="tabular muted" style={{ padding: "10px 6px" }}>
                  {Math.round(r.poolAgeDays)}d
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SourceDrilldown label="Inspect CoinGecko endpoints behind this table" sources={sources} />
    </section>
  );
}

export function GainersClient({
  initial,
}: {
  initial: {
    generatedAt: string;
    report: GainersLosersReport;
    sources: SourceSummary[];
  } | null;
}) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/gainers?refresh=1");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh");
    } finally {
      setLoading(false);
    }
  }

  if (!data) {
    return (
      <div className="card" style={{ marginTop: 24, display: "grid", gap: 12 }}>
        <h3 style={{ margin: 0 }}>No cached gainers report yet</h3>
        <p className="muted" style={{ margin: 0 }}>
          Click below to build the live filtered Solana Top 10 gainers &amp; losers from CoinGecko (or run{" "}
          <span className="mono">npm run gainers</span>).
        </p>
        <div>
          <button type="button" className="btn btn-primary" onClick={refresh} disabled={loading}>
            {loading ? "Fetching live Solana universe…" : "Build live Gainers & Losers"}
          </button>
        </div>
        {error && <p style={{ margin: 0, fontWeight: 700 }}>{error}</p>}
      </div>
    );
  }

  const th = data.report.thresholds;
  const srcRefs = data.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }));

  return (
    <div style={{ display: "grid", gap: 22, marginTop: 24 }}>
      {/* Transparent config thresholds bar (SPEC Section 5) */}
      <div className="card card-tint" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
        <div style={{ display: "grid", gap: 4 }}>
          <div className="stat-label">Active Liquidity &amp; Safety Filters (from config.ts)</div>
          <div className="tabular" style={{ fontSize: "0.9rem", fontWeight: 700 }}>
            Solana Liquidity ≥ {fmtUsd(th.minSolanaLiquidityUsd)} · 24h Vol ≥ {fmtUsd(th.minSolanaVolume24hUsd)} · Pool
            Age ≥ {th.minPoolAgeDays}d · MCap ≥ {fmtUsd(th.minMarketCapUsd)}
          </div>
          <div className="muted" style={{ fontSize: "0.8rem" }}>
            {data.report.eligibleCount} qualified Solana tokens · updated {new Date(data.generatedAt).toUTCString()}
          </div>
        </div>

        <button type="button" className="btn btn-sm btn-primary" onClick={refresh} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh live data"}
        </button>
      </div>

      {error && (
        <div className="card card-navy">
          <strong>Error:</strong> {error}
        </div>
      )}

      <LeaderboardTable
        title="Top 10 Weekly Gainers"
        subtitle="Strongest 7-day performers that pass Solana onchain liquidity, volume, and pool-age gates."
        rows={data.report.topGainers}
        sources={srcRefs}
      />

      <LeaderboardTable
        title="Top 10 Weekly Losers"
        subtitle="Weakest 7-day performers inside the same verified Solana universe."
        rows={data.report.topLosers}
        sources={srcRefs}
      />
    </div>
  );
}
