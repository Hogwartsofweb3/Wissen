import { SourceDrilldown } from "@/components/SourceBadge";
import type { NewsStoriesResult } from "@/lib/modules/newsStories";
import { readShortReport } from "@/lib/reports/cache";

export const dynamic = "force-dynamic";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

export default async function NewsStoriesPage() {
  const data = await readShortReport<NewsStoriesResult>("news-latest");

  return (
    <section className="hero" style={{ paddingTop: 40, display: "grid", gap: 24 }}>
      <div>
        <span className="pill pill-blue">Headline Triggers + Live Market Evidence</span>
        <h1 className="page-title">
          Solana <em>News Stories.</em>
        </h1>
        <p className="lead">
          Headlines from CoinGecko&apos;s <span className="mono">/news</span> endpoint act only as triggers. Wissen
          wraps each headline with live price action, Solana DEX liquidity, and CoinGecko{" "}
          <span className="mono">/insights</span> context so readers can verify whether the market agrees.
        </p>
      </div>

      {!data || !data.stories.length ? (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <span className="pill pill-blue" style={{ justifySelf: "start" }}>
            Short-Lived Cache Policy (&lt; 24h)
          </span>
          <h3 style={{ margin: 0 }}>Live Solana news stories refresh on demand</h3>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            CoinGecko <span className="mono">/news</span> headlines and <span className="mono">/insights</span> are
            fetched live and never stored in git. Once your live API key is active on this host, each headline pairs
            automatically with price action and Solana DEX liquidity.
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
          <div style={{ display: "grid", gap: 18 }}>
            {data.stories.map((st) => {
              const up = (st.change7dPct ?? 0) >= 0;
              return (
                <article key={st.id} className="card card-lift" style={{ display: "grid", gap: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span className="pill pill-navy">{st.triggerSymbol}</span>
                      <span className="pill pill-blue">{st.sector}</span>
                      <span className="muted" style={{ fontSize: "0.8rem" }}>
                        {st.sourceName} · {new Date(st.postedAt).toUTCString()}
                      </span>
                    </div>

                    {st.change7dPct !== null && (
                      <span className={`status-badge ${up ? "status-hit" : "status-miss"} tabular`} style={{ fontSize: "0.75rem" }}>
                        <span>{up ? "▲" : "▼"}</span>
                        <span>
                          {up ? "+" : ""}
                          {st.change7dPct.toFixed(1)}% (7d)
                        </span>
                      </span>
                    )}
                  </div>

                  <h2 style={{ margin: 0, fontSize: "1.3rem", letterSpacing: "-0.02em", lineHeight: 1.3 }}>
                    <a href={st.url} target="_blank" rel="noreferrer" style={{ color: "var(--navy)" }}>
                      {st.headline} ↗
                    </a>
                  </h2>

                  <div className="code-box" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                    <span>
                      <strong>Market Evidence:</strong> {st.evidenceLine}
                    </span>
                    {st.marketCapUsd > 0 && (
                      <span className="tabular muted">MCap {fmtUsd(st.marketCapUsd)}</span>
                    )}
                  </div>

                  {st.insights.length > 0 && (
                    <div style={{ display: "grid", gap: 8 }}>
                      <div className="stat-label">CoinGecko AI Coin Insights ({st.triggerSymbol})</div>
                      {st.insights.map((ins, i) => (
                        <div
                          key={`${st.id}-ins-${i}`}
                          style={{
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: "var(--blue-tint)",
                            border: "1.5px solid var(--blue)",
                            fontSize: "0.86rem",
                          }}
                        >
                          <strong>{ins.title}</strong>
                          <p style={{ margin: "4px 0 0", lineHeight: 1.5 }}>{ins.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <SourceDrilldown
            label="Inspect CoinGecko /news, /insights, and market endpoints"
            sources={data.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
          />
        </>
      )}
    </section>
  );
}
