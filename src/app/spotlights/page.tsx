import { SourceDrilldown } from "@/components/SourceBadge";
import type { SpotlightsResult } from "@/lib/modules/spotlights";
import { readShortReport } from "@/lib/reports/cache";

export const dynamic = "force-dynamic";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

const fmtPrice = (n: number) =>
  n >= 100 ? `$${n.toFixed(2)}` : n >= 1 ? `$${n.toFixed(3)}` : `$${n.toPrecision(4)}`;

export default async function SpotlightsPage() {
  const data = await readShortReport<SpotlightsResult>("spotlights-latest");

  return (
    <section className="hero" style={{ paddingTop: 40, display: "grid", gap: 24 }}>
      <div>
        <span className="pill pill-blue">Two Daily Picks · Leading Sectors</span>
        <h1 className="page-title">
          Altcoin <em>Spotlights.</em>
        </h1>
        <p className="lead">
          Two liquid Solana altcoins per day selected strictly from the leading rotation sectors, screened for onchain
          Solana DEX liquidity, pool age, holder concentration, and mint/freeze/honeypot authorities. Research only,
          never financial advice.
        </p>
      </div>

      {!data || !data.spotlights.length ? (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <span className="pill pill-blue" style={{ justifySelf: "start" }}>
            Short-Lived Cache Policy (&lt; 24h)
          </span>
          <h3 style={{ margin: 0 }}>Daily spotlights refresh live from CoinGecko</h3>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            Because raw CoinGecko data is never committed to git, daily spotlights populate once the live data feed is
            connected. Each spotlight includes Solana DEX liquidity, top-10 holder concentration, and authority flags.
          </p>
          <details>
            <summary className="muted" style={{ cursor: "pointer", fontSize: "0.78rem", fontWeight: 600 }}>
              Developer / local CLI note
            </summary>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.78rem" }}>
              Run <span className="mono">npm run issue:build</span> locally with{" "}
              <span className="mono">COINGECKO_API_KEY</span> set.
            </p>
          </details>
        </div>
      ) : (
        <>
          <div className="card card-tint" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
            <div>
              <div className="stat-label">Spotlight Selection Date</div>
              <strong className="tabular">{data.date}</strong> · Leading sectors:{" "}
              <strong>{data.leadingSectors.join(" & ")}</strong>
            </div>
            <span className="pill">{data.spotlights.length} daily spotlights</span>
          </div>

          <div className="grid" style={{ margin: 0 }}>
            {data.spotlights.map((sp) => {
              const up = sp.change7dPct >= 0;
              return (
                <article key={sp.id} className="card card-lift" style={{ display: "grid", gap: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <span className="pill pill-navy">Spotlight #{sp.slot}</span>
                      <span className="pill pill-blue">{sp.sector}</span>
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
                    <h2 style={{ margin: "0 0 4px", fontSize: "1.5rem", letterSpacing: "-0.02em" }}>
                      {sp.name} ({sp.symbol.toUpperCase()})
                    </h2>
                    <div className="mono muted" style={{ fontSize: "0.75rem", wordBreak: "break-all" }}>
                      Solana Mint: {sp.address}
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
                      <div className="stat-label">Solana DEX Liq</div>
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

                  <div>
                    <div className="stat-label" style={{ marginBottom: 6 }}>
                      Onchain Liquidity &amp; Safety Checks Passed
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: "0.88rem" }}>
                      {sp.checksPassed.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="stat-label" style={{ marginBottom: 6 }}>
                      Risk Flags
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {sp.security.riskFlags.map((f) => (
                        <span key={f} className="pill">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className="muted" style={{ margin: 0, fontSize: "0.78rem" }}>
                    {sp.disclaimer} Sector {sp.sector} 7d Rotation Delta:{" "}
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
            label="Inspect CoinGecko onchain & market sources behind today's spotlights"
            sources={data.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
          />
        </>
      )}
    </section>
  );
}
