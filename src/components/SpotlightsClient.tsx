"use client";

import { useEffect, useRef, useState } from "react";
import type { SpotlightItem, SpotlightsResult } from "@/lib/modules/spotlights";
import { CardShareBar } from "./CardShareBar";
import { SourceDrilldown } from "./SourceBadge";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

function SpotlightCard({ sp }: { sp: SpotlightItem }) {
  const cardRef = useRef<HTMLElement>(null);
  const up = sp.change7dPct >= 0;
  const shareText = `Wissen Daily Altcoin Spotlight (${sp.date}): $${sp.symbol.toUpperCase()} (${sp.name}) | Price ${fmtPrice(sp.priceUsd)} (${up ? "+" : ""}${sp.change7dPct.toFixed(1)}% 7d) | MCap ${fmtUsd(sp.marketCapUsd)} | Solana Liquidity ${fmtUsd(sp.solanaLiquidityUsd)}. Full research card attached. Data by CoinGecko API @coingecko_api @superteam`;

  return (
    <article
      ref={cardRef}
      className="card card-lift"
      style={{ display: "flex", flexDirection: "column", gap: 16, alignSelf: "start" }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          rowGap: 8,
          columnGap: 8,
        }}
      >
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", minWidth: 0 }}>
          <span className="pill pill-navy" style={{ whiteSpace: "nowrap" }}>Pick #{sp.slot}</span>
          <span className="pill pill-blue" style={{ whiteSpace: "nowrap" }}>{sp.sector}</span>
          <span className="pill tabular" style={{ whiteSpace: "nowrap" }}>{sp.date}</span>
        </div>
        <span
          className={`status-badge ${up ? "status-hit" : "status-miss"} tabular`}
          style={{ fontSize: "0.75rem", flexShrink: 0, whiteSpace: "nowrap" }}
        >
          <span>{up ? "▲" : "▼"}</span>
          <span>
            {up ? "+" : ""}
            {sp.change7dPct.toFixed(1)}% (7d)
          </span>
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <h2 style={{ margin: 0, fontSize: "1.4rem", lineHeight: 1.2, letterSpacing: "-0.02em", overflowWrap: "anywhere" }}>
          {sp.name} ({sp.symbol.toUpperCase()})
        </h2>
        <div className="mono muted" style={{ fontSize: "0.75rem", wordBreak: "break-all", lineHeight: 1.4 }}>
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

      {sp.catalysts && (
        <div
          className="card-tint"
          style={{
            padding: "16px",
            borderRadius: 12,
            border: "1px solid rgba(11, 31, 75, 0.14)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div className="stat-label" style={{ color: "var(--blue)", lineHeight: 1.3 }}>
            {sp.catalysts.hasAnnouncement ? "Why It Is Moving (CoinGecko Catalysts)" : "Why It Is On Today's Board"}
          </div>
          <div style={{ fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.45 }}>{sp.catalysts.headline}</div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 0,
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              fontSize: "0.87rem",
              lineHeight: 1.5,
            }}
          >
            {sp.catalysts.bullets.map((b) => (
              <li key={b} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <span style={{ color: "var(--blue)", fontWeight: 800, flexShrink: 0 }}>-&gt;</span>
                <span style={{ overflowWrap: "anywhere" }}>{b}</span>
              </li>
            ))}
          </ul>
          {sp.catalysts.newsLinks.length > 0 && (
            <div data-share-ignore="true" style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 2 }}>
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
          <div
            className="muted"
            style={{
              display: "block",
              fontSize: "0.84rem",
              lineHeight: 1.55,
              overflowWrap: "anywhere",
              paddingTop: 2,
            }}
          >
            {sp.catalysts.whatItIs}
          </div>
          <div
            style={{
              display: "block",
              fontSize: "0.83rem",
              lineHeight: 1.55,
              color: "var(--navy)",
              fontWeight: 700,
              overflowWrap: "anywhere",
              paddingTop: 4,
              borderTop: "1px solid rgba(11, 31, 75, 0.1)",
            }}
          >
            {sp.catalysts.riskSummary}
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div className="stat-label">Safety Checks Passed</div>
        <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, fontSize: "0.86rem", lineHeight: 1.45 }}>
          {sp.checksPassed.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>

      <CardShareBar
        targetRef={cardRef}
        filename={`wissen-spotlight-${sp.symbol.toLowerCase()}-${sp.date}.png`}
        shareText={shareText}
        backgroundColor="#ffffff"
      />

      <p className="muted" style={{ margin: 0, fontSize: "0.78rem", lineHeight: 1.45 }}>
        {sp.disclaimer} Sector {sp.sector} 7-day share change:{" "}
        <strong>
          {sp.sectorDeltaPp >= 0 ? "+" : ""}
          {sp.sectorDeltaPp.toFixed(2)}pp
        </strong>{" "}
        · Data by CoinGecko API.
      </p>
    </article>
  );
}

export function SpotlightsClient({ initial }: { initial: SpotlightsResult | null }) {
  const [data, setData] = useState<SpotlightsResult | null>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bothGridRef = useRef<HTMLDivElement>(null);

  async function loadLive(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/spotlights${refresh ? "?refresh=1" : ""}`);
      const text = await res.text();
      let json: SpotlightsResult & { error?: string };
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error("CoinGecko took a little longer than usual. Click Load Today's Spotlights to retry.");
      }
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

  const combinedShareText = `Wissen Daily Altcoin Spotlights (${data.date}): ${data.spotlights
    .map(
      (s) =>
        `$${s.symbol.toUpperCase()} (${s.change7dPct >= 0 ? "+" : ""}${s.change7dPct.toFixed(1)}% 7d, ${fmtUsd(s.solanaLiquidityUsd)} Solana liq)`,
    )
    .join(" & ")}. Full research cards attached. Data by CoinGecko API @coingecko_api @superteam`;

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="card card-tint" style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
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

        <CardShareBar
          targetRef={bothGridRef}
          filename={`wissen-spotlights-${data.date}.png`}
          shareText={combinedShareText}
          backgroundColor="#F7F5EF"
          xLabel="Share Both Cards on X"
          downloadLabel="Download Both Cards (PNG)"
        />
      </div>

      {error && (
        <div className="card card-navy" role="alert">
          <strong>Error:</strong> {error}
        </div>
      )}

      <div ref={bothGridRef} className="grid-2" style={{ margin: 0, padding: 4 }}>
        {data.spotlights.map((sp) => (
          <SpotlightCard key={sp.id} sp={sp} />
        ))}
      </div>

      <SourceDrilldown
        label="See CoinGecko data sources behind today's spotlights"
        sources={data.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
      />
    </div>
  );
}
