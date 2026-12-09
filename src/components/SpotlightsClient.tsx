"use client";

import { useEffect, useState } from "react";
import type { SpotlightsResult } from "@/lib/modules/spotlights";
import { WhatsAppLogo, XLogo } from "./BrandLogos";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

export function SpotlightsClient({ initial }: { initial: SpotlightsResult | null }) {
  const [data, setData] = useState<SpotlightsResult | null>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadLive(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/spotlights${refresh ? "?refresh=1" : ""}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Request failed (HTTP ${res.status})`);
      setData(json as SpotlightsResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load daily spotlights");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initial || !initial.spotlights.length) {
      void loadLive(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data || !data.spotlights.length) {
    return (
      <div className="card" style={{ display: "grid", gap: 12 }}>
        <span className="pill pill-blue" style={{ justifySelf: "start" }}>
          Live CoinGecko Feed
        </span>
        <h3 style={{ margin: 0 }}>
          {loading ? "Loading today's two Solana spotlights..." : "Load today's two Solana spotlights"}
        </h3>
        <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
          Wissen checks CoinGecko market data, Solana DEX liquidity, holder distribution, token safety flags, and live
          news catalysts for today&apos;s two spotlight picks (takes ~15 seconds).
        </p>
        <div>
          <button type="button" className="btn btn-primary" onClick={() => loadLive(false)} disabled={loading}>
            {loading ? "Loading live spotlights..." : "Load Today's Spotlights"}
          </button>
        </div>
        {error && (
          <div className="code-box" role="alert">
            <strong>Could not load:</strong> {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div
        className="card card-tint"
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}
      >
        <div>
          <div className="stat-label">Spotlight Date</div>
          <strong className="tabular" style={{ fontSize: "1.05rem" }}>
            {data.date}
          </strong>{" "}
          · Leading sectors: <strong>{data.leadingSectors.join(" & ")}</strong>
        </div>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => loadLive(true)} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh Live Picks"}
        </button>
      </div>

      {error && (
        <div className="card card-navy" role="alert">
          <strong>Error:</strong> {error}
        </div>
      )}

      <div className="grid-2" style={{ margin: 0 }}>
        {data.spotlights.map((sp) => {
          const up = sp.change7dPct >= 0;
          const shareText = `Altcoin Spotlight (${sp.date}): $${sp.symbol.toUpperCase()} (${sp.name}) is ${up ? "up" : "down"} ${Math.abs(sp.change7dPct).toFixed(1)}% over 7d at ${fmtPrice(sp.priceUsd)} with ${fmtUsd(sp.solanaVolume24hUsd)} 24h Solana volume. ${sp.catalysts?.bullets?.[0] ?? ""} Research only, not financial advice. Data by CoinGecko API.`;
          const xUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
          const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

          return (
            <article key={sp.id} className="card card-lift" style={{ display: "grid", gap: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span className="pill pill-navy">Pick #{sp.slot}</span>
                  <span className="pill pill-blue">{sp.sector}</span>
                  <span className="pill tabular">{sp.date}</span>
                </div>
                <span className={`status-badge ${up ? "status-hit" : "status-miss"} tabular`} style={{ fontSize: "0.75rem" }}>
                  <span>{up ? "▲" : "▼"}</span>
                  <span>
                    {up ? "+" : ""}
                    {sp.change7dPct.toFixed(1)}% (7d)
                  </span>
                </span>
              </div>

              <div>
                <h2 style={{ margin: "0 0 4px", fontSize: "1.45rem", letterSpacing: "-0.02em" }}>
                  {sp.name} ({sp.symbol.toUpperCase()})
                </h2>
                <div className="mono muted" style={{ fontSize: "0.75rem", wordBreak: "break-all" }}>
                  Solana Address: {sp.address}
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
                <div className="code-box">
                  <div className="stat-label">Price</div>
                  <div className="tabular" style={{ fontSize: "1.1rem", fontWeight: 800, marginTop: 3 }}>
                    {fmtPrice(sp.priceUsd)}
                  </div>
                </div>
                <div className="code-box">
                  <div className="stat-label">Market Cap</div>
                  <div className="tabular" style={{ fontSize: "1.1rem", fontWeight: 800, marginTop: 3 }}>
                    {fmtUsd(sp.marketCapUsd)}
                  </div>
                </div>
                <div className="code-box">
                  <div className="stat-label">Solana Liquidity</div>
                  <div className="tabular" style={{ fontSize: "1.05rem", fontWeight: 800, marginTop: 3 }}>
                    {fmtUsd(sp.solanaLiquidityUsd)}{" "}
                    <span className="muted" style={{ fontSize: "0.76rem" }}>
                      ({sp.liquidityToMcapPct.toFixed(2)}%)
                    </span>
                  </div>
                </div>
                <div className="code-box">
                  <div className="stat-label">Top-10 Holders</div>
                  <div className="tabular" style={{ fontSize: "1.05rem", fontWeight: 800, marginTop: 3 }}>
                    {sp.security.top10HoldersPct !== null ? `${sp.security.top10HoldersPct.toFixed(1)}%` : "n/a"}
                  </div>
                </div>
              </div>

              {/* Key Catalysts / Key Things to Know */}
              {sp.catalysts && (
                <div className="card-tint" style={{ padding: "14px 16px", borderRadius: 12, border: "1px solid rgba(11, 31, 75, 0.14)", display: "grid", gap: 10 }}>
                  <div className="stat-label" style={{ color: "var(--blue)" }}>
                    {sp.catalysts.hasAnnouncement ? "Why It Is Moving (CoinGecko Catalysts)" : "Why It Is On Today's Board"}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.45 }}>{sp.catalysts.headline}</div>
                  <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 6, fontSize: "0.87rem", lineHeight: 1.5 }}>
                    {sp.catalysts.bullets.map((b) => (
                      <li key={b} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                        <span style={{ color: "var(--blue)", fontWeight: 800 }}>-&gt;</span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  {sp.catalysts.newsLinks.length > 0 && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 2 }}>
                      {sp.catalysts.newsLinks.map((nl) => (
                        <a
                          key={nl.url}
                          href={nl.url}
                          target="_blank"
                          rel="noreferrer"
                          className="pill"
                          style={{ textDecoration: "none", fontSize: "0.74rem" }}
                        >
                          {nl.sourceName} ↗
                        </a>
                      ))}
                    </div>
                  )}
                  <p className="muted" style={{ margin: 0, fontSize: "0.84rem", lineHeight: 1.5 }}>
                    {sp.catalysts.whatItIs}
                  </p>
                  <p style={{ margin: 0, fontSize: "0.83rem", lineHeight: 1.5, color: "var(--navy)" }}>
                    <strong>{sp.catalysts.riskSummary}</strong>
                  </p>
                </div>
              )}

              <div>
                <div className="stat-label" style={{ marginBottom: 6 }}>
                  Safety Checks Passed
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: "0.86rem" }}>
                  {sp.checksPassed.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <a href={xUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-primary">
                  <XLogo size={13} />
                  <span>Share on X</span>
                </a>
                <a href={waUrl} target="_blank" rel="noreferrer" className="btn btn-sm">
                  <WhatsAppLogo size={13} />
                  <span>WhatsApp</span>
                </a>
              </div>

              <p className="muted" style={{ margin: 0, fontSize: "0.78rem" }}>
                {sp.disclaimer} Sector {sp.sector} 7-day share change:{" "}
                <strong>
                  {sp.sectorDeltaPp >= 0 ? "+" : ""}
                  {sp.sectorDeltaPp.toFixed(2)}pp
                </strong>
                .
              </p>
            </article>
          );
        })}
      </div>

      <SourceDrilldown
        label="See CoinGecko data sources behind today's spotlights"
        sources={data.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
      />
    </div>
  );
}
