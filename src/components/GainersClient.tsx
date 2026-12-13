"use client";

import { useRef, useState } from "react";
import type { GainerCandidate, GainersLosersReport } from "@/lib/gainers/compute";
import type { SourceSummary } from "@/lib/coingecko/sources";
import { CardShareBar } from "./CardShareBar";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

function MoveBadge({ pct }: { pct: number }) {
  const up = pct >= 0;
  return (
    <span className={`status-badge ${up ? "status-hit" : "status-miss"} tabular`} style={{ fontSize: "0.75rem" }}>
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
  const tableRef = useRef<HTMLElement>(null);
  const top = rows[0];
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const shareText = top
    ? `Wissen ${title}: #1 is $${top.symbol.toUpperCase()} (${top.change7dPct >= 0 ? "+" : ""}${top.change7dPct.toFixed(1)}% 7d, ${fmtUsd(top.solanaLiquidityUsd)} Solana liquidity). Filtered leaderboard card attached. Data by CoinGecko API @coingecko_api @superteam`
    : `Wissen ${title}. Filtered Solana leaderboard card attached. Data by CoinGecko API.`;

  return (
    <section ref={tableRef} className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 style={{ margin: "0 0 4px", fontSize: "1.35rem", lineHeight: 1.25, letterSpacing: "-0.02em" }}>{title}</h2>
          <p className="muted" style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.45 }}>
            {subtitle}
          </p>
        </div>
        <span className="pill" style={{ flexShrink: 0, whiteSpace: "nowrap" }}>{rows.length} tokens</span>
      </div>

      {/* Desktop 8-column table */}
      <div className="desktop-table">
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

      {/* Mobile card stack */}
      <div className="mobile-cards">
        {rows.map((r, i) => (
          <div key={`m-${r.id}`} className="code-box" style={{ display: "grid", gap: 8, fontFamily: "inherit" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span className="muted tabular" style={{ fontWeight: 800 }}>
                  #{i + 1}
                </span>
                <strong>{r.symbol.toUpperCase()}</strong>
                <span className="pill" style={{ fontSize: "0.68rem", padding: "1px 8px" }}>
                  {r.sector}
                </span>
              </div>
              <MoveBadge pct={r.change7dPct} />
            </div>
            <div className="tabular muted" style={{ fontSize: "0.78rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              <span>Price: <strong style={{ color: "var(--navy)" }}>{fmtPrice(r.priceUsd)}</strong></span>
              <span>MCap: {fmtUsd(r.marketCapUsd)}</span>
              <span>Solana Liq: {fmtUsd(r.solanaLiquidityUsd)}</span>
              <span>Pool Age: {Math.round(r.poolAgeDays)}d</span>
            </div>
          </div>
        ))}
      </div>

      <CardShareBar
        targetRef={tableRef}
        filename={`wissen-${slug}.png`}
        shareText={shareText}
        backgroundColor="#ffffff"
      />

      <div data-share-ignore="true">
        <SourceDrilldown label="Inspect CoinGecko endpoints behind this table" sources={sources} />
      </div>
    </section>
  );
}

export function GainersClient({
  initial,
}: {
  initial: {
    generatedAt: string;
    report: GainersLosersReport;
    screenedCount?: number;
    noiseBlockedCount?: number;
    excludedBreakdown?: Record<string, number>;
    sources: SourceSummary[];
  } | null;
}) {
  const [data, setData] = useState(initial);
  const [sectorFilter, setSectorFilter] = useState<string>("All");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/gainers?refresh=1");
      const text = await res.text();
      let json: {
        generatedAt: string;
        report: GainersLosersReport;
        screenedCount?: number;
        noiseBlockedCount?: number;
        excludedBreakdown?: Record<string, number>;
        sources: SourceSummary[];
        error?: string;
      };
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error("CoinGecko took a little longer than usual. Click Load Live Gainers & Losers to retry.");
      }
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
        <span className="pill pill-blue" style={{ justifySelf: "start" }}>
          Live Data Ready on Demand
        </span>
        <h3 style={{ margin: 0 }}>Filtered movers refresh on demand</h3>
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          To follow CoinGecko&apos;s data rules, Wissen fetches live Solana markets and DEX pools on demand instead of
          storing stale tables. Tap below to load the liquidity-screened Top 10 weekly movers (takes ~6 to 12 seconds on
          first load).
        </p>
        <div>
          <button type="button" className="btn btn-primary" onClick={refresh} disabled={loading}>
            {loading ? "Fetching live Solana universe…" : "Load Live Gainers & Losers"}
          </button>
        </div>
        {error && (
          <div className="code-box" role="alert">
            <strong>Live fetch note:</strong> {error}
          </div>
        )}
        <details>
          <summary className="muted" style={{ cursor: "pointer", fontSize: "0.78rem", fontWeight: 600 }}>
            Developer / local CLI note
          </summary>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.78rem" }}>
            Set <span className="mono">COINGECKO_API_KEY</span> in your environment (or run{" "}
            <span className="mono">npm run gainers</span> locally) to populate the short-lived cache.
          </p>
        </details>
      </div>
    );
  }

  const th = data.report.thresholds;
  const srcRefs = data.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }));
  const availableSectors = [
    "All",
    ...Array.from(new Set([...data.report.topGainers, ...data.report.topLosers].map((r) => r.sector))),
  ];
  const filteredGainers =
    sectorFilter === "All" ? data.report.topGainers : data.report.topGainers.filter((r) => r.sector === sectorFilter);
  const filteredLosers =
    sectorFilter === "All" ? data.report.topLosers : data.report.topLosers.filter((r) => r.sector === sectorFilter);

  return (
    <div style={{ display: "grid", gap: 22, marginTop: 24 }}>
      <div className="card card-tint" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
          <div style={{ display: "grid", gap: 4 }}>
            <div className="stat-label">Active Liquidity &amp; Safety Filters (from config.ts)</div>
            <div className="tabular" style={{ fontSize: "0.88rem", fontWeight: 700 }}>
              Solana Liq ≥ {fmtUsd(th.minSolanaLiquidityUsd)} · 24h Vol ≥ {fmtUsd(th.minSolanaVolume24hUsd)} · Pool Age ≥{" "}
              {th.minPoolAgeDays}d · MCap ≥ {fmtUsd(th.minMarketCapUsd)}
            </div>
            <div className="muted" style={{ fontSize: "0.8rem" }}>
              {data.report.eligibleCount} qualified Solana tokens · updated {new Date(data.generatedAt).toUTCString()}
            </div>
          </div>

          <button type="button" className="btn btn-sm btn-primary" onClick={refresh} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh live data"}
          </button>
        </div>

        {/* Noise Blocked Transparency Bar */}
        {typeof data.noiseBlockedCount === "number" && data.noiseBlockedCount > 0 && (
          <div
            className="code-box"
            style={{ fontFamily: "inherit", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}
          >
            <div>
              <strong style={{ color: "var(--blue)" }}>Noise Blocked:</strong>{" "}
              <strong className="tabular">{data.noiseBlockedCount.toLocaleString()}</strong> tokens stripped out from{" "}
              <span className="tabular">{(data.screenedCount ?? data.noiseBlockedCount + data.report.eligibleCount).toLocaleString()}</span>{" "}
              screened Solana ecosystem coins (illiquid pools, too-new pools, stablecoins, or multichain noise).
            </div>
            {data.excludedBreakdown && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {data.excludedBreakdown.low_solana_liquidity ? (
                  <span className="pill tabular">{data.excludedBreakdown.low_solana_liquidity} low liq</span>
                ) : null}
                {data.excludedBreakdown.pool_too_new ? (
                  <span className="pill tabular">{data.excludedBreakdown.pool_too_new} too new</span>
                ) : null}
                {data.excludedBreakdown.low_solana_volume ? (
                  <span className="pill tabular">{data.excludedBreakdown.low_solana_volume} low vol</span>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* 1-Click Sector Filter Pills */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span className="stat-label" style={{ marginRight: 4 }}>Filter by sector:</span>
          {availableSectors.map((sec) => (
            <button
              key={sec}
              type="button"
              className={`btn btn-sm${sectorFilter === sec ? " btn-navy" : ""}`}
              onClick={() => setSectorFilter(sec)}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="card card-navy">
          <strong>Error:</strong> {error}
        </div>
      )}

      <LeaderboardTable
        title={sectorFilter === "All" ? "Top 10 Weekly Gainers" : `Weekly Gainers (${sectorFilter})`}
        subtitle="Strongest 7-day performers that pass Solana onchain liquidity, volume, and pool-age gates."
        rows={filteredGainers}
        sources={srcRefs}
      />

      <LeaderboardTable
        title={sectorFilter === "All" ? "Top 10 Weekly Losers" : `Weekly Losers (${sectorFilter})`}
        subtitle="Weakest 7-day performers inside the same verified Solana universe."
        rows={filteredLosers}
        sources={srcRefs}
      />
    </div>
  );
}
