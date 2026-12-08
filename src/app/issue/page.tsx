import Link from "next/link";
import { RotationChart } from "@/components/RotationChart";
import { SourceDrilldown } from "@/components/SourceBadge";
import { RANKING, SECTOR_PRIORITY, UNIVERSE } from "@/lib/config";
import { listForecasts } from "@/lib/forecasts/store";
import type { ProtocolComparisonResult } from "@/lib/modules/comparison";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";
import { listDrafts } from "@/lib/writing/drafts";

export const dynamic = "force-dynamic";

const fmtUsd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;

export default async function WeeklyIssuePage() {
  const [rotation, comparison, drafts, forecasts] = await Promise.all([
    readShortReport<RotationResult>("rotation-latest"),
    readShortReport<ProtocolComparisonResult>("comparison-latest"),
    listDrafts(),
    listForecasts(),
  ]);

  const weeklyNote = drafts.find((d) => d.kind === "weekly_note") ?? null;
  const latestThesis = forecasts.find((f) => f.payload.kind === "token") ?? null;

  return (
    <section className="hero" style={{ paddingTop: 40, display: "grid", gap: 26 }}>
      <div>
        <span className="pill pill-blue">Weekly Research Issue</span>
        <h1 className="page-title">
          Solana Narrative <em>Rotation.</em>
        </h1>
        <p className="lead">
          Each token is counted once under its primary sector (priority: {SECTOR_PRIORITY.join(" → ")}). Sectors with
          fewer than {RANKING.minTokensPerSector} liquid tokens are flagged thin and excluded from leadership.
        </p>
      </div>

      {/* Published universe config strip (SPEC Section 5) */}
      <div className="card card-tint" style={{ display: "grid", gap: 6 }}>
        <div className="stat-label">Universe Filter Thresholds (config.ts)</div>
        <div className="tabular" style={{ fontSize: "0.9rem", fontWeight: 700 }}>
          Solana DEX Liquidity ≥ {fmtUsd(UNIVERSE.minSolanaLiquidityUsd)} · 24h Volume ≥{" "}
          {fmtUsd(UNIVERSE.minSolanaVolume24hUsd)} · Pool Age ≥ {UNIVERSE.minPoolAgeDays}d · Market Cap ≥{" "}
          {fmtUsd(UNIVERSE.minMarketCapUsd)} · Excludes: {UNIVERSE.excludeCategories.join(", ")}
        </div>
      </div>

      {/* Rotation Delta Chart */}
      {rotation ? (
        <RotationChart
          sectors={rotation.report.sectors}
          leader={rotation.report.leader}
          trackedMcapNowUsd={rotation.report.trackedMcapNowUsd}
          trackedMcap7dUsd={rotation.report.trackedMcap7dUsd}
          tokenCount={rotation.report.tokenCount}
          sources={rotation.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
        />
      ) : (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <span className="pill pill-blue" style={{ justifySelf: "start" }}>
            Short-Lived Cache Policy (&lt; 24h)
          </span>
          <h3 style={{ margin: 0 }}>Weekly rotation data refreshes on demand</h3>
          <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>
            Wissen never commits CoinGecko market responses to the repo. Live rotation charts appear automatically once
            connected to your API key—meanwhile, you can still inspect the Weekly Note, stamped Weekly Thesis, and
            public Scorecard below.
          </p>
          <details>
            <summary className="muted" style={{ cursor: "pointer", fontSize: "0.78rem", fontWeight: 600 }}>
              Developer / local CLI note
            </summary>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.78rem" }}>
              Run <span className="mono">npm run issue:build</span> (or <span className="mono">npm run rotation</span>)
              locally with <span className="mono">COINGECKO_API_KEY</span> set.
            </p>
          </details>
        </div>
      )}

      {/* Weekly Narrative Note (Rule 4: only shows published state if human-approved) */}
      <section className="card" style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill">Weekly Narrative Note</span>
            <h2 style={{ margin: "8px 0 0", fontSize: "1.45rem" }}>
              {weeklyNote ? weeklyNote.title : "No weekly note drafted yet"}
            </h2>
          </div>

          {weeklyNote && (
            <Link href="/approval" className="btn btn-sm">
              {weeklyNote.status === "approved" ? "✓ Human Approved" : "Review in Approval Queue →"}
            </Link>
          )}
        </div>

        {weeklyNote ? (
          <>
            <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.65, fontSize: "0.98rem" }}>{weeklyNote.body}</div>
            <div className="muted" style={{ fontSize: "0.8rem" }}>
              Status: <strong>{weeklyNote.status}</strong> · Number-Check:{" "}
              <strong>
                {weeklyNote.numberCheck.passed
                  ? `PASSED (${weeklyNote.numberCheck.checkedCount}/${weeklyNote.numberCheck.checkedCount} verified)`
                  : "REJECTED"}
              </strong>
            </div>
            <SourceDrilldown label="Inspect sources behind the weekly note" sources={weeklyNote.sources} />
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Run <span className="mono">npm run draft:weekly</span> to generate a Number-Checked weekly note.
          </p>
        )}
      </section>

      {/* Protocol Comparison (Top 3 inside winning sector, SPEC Section 3.2) */}
      <section className="card" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill pill-blue">Protocol Comparison · Winning Sector</span>
            <h2 style={{ margin: "8px 0 4px", fontSize: "1.45rem" }}>
              Top 3 in {comparison?.winningSector ?? rotation?.report.leader ?? "Winning Sector"}
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
              Side-by-side market cap, Solana DEX liquidity depth, top-10 holder concentration, and onchain security checks.
            </p>
          </div>
          {comparison && (
            <span className="pill pill-navy tabular">
              Sector Delta: {comparison.sectorDeltaPp >= 0 ? "+" : ""}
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
                    <th style={{ padding: "8px 6px" }}>Protocol / Token</th>
                    <th style={{ padding: "8px 6px" }}>Market Cap</th>
                    <th style={{ padding: "8px 6px" }}>Sector Share</th>
                    <th style={{ padding: "8px 6px" }}>7d Move</th>
                    <th style={{ padding: "8px 6px" }}>Solana Liq (Liq/MCap)</th>
                    <th style={{ padding: "8px 6px" }}>Top-10 Holders</th>
                    <th style={{ padding: "8px 6px" }}>Onchain Risk Flags</th>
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
                        {p.security.top10HoldersPct !== null ? `${p.security.top10HoldersPct.toFixed(1)}%` : "—"}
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
                    <span>MCap: {fmtUsd(p.marketCapUsd)}</span>
                    <span>Sector Share: {p.shareOfSectorPct.toFixed(1)}%</span>
                    <span>Sol Liq: {fmtUsd(p.solanaLiquidityUsd)}</span>
                    <span>Top-10: {p.security.top10HoldersPct !== null ? `${p.security.top10HoldersPct.toFixed(1)}%` : "—"}</span>
                  </div>
                  <div style={{ fontSize: "0.76rem", color: "var(--navy)" }}>{p.security.riskFlags.join(" · ")}</div>
                </div>
              ))}
            </div>
            <SourceDrilldown
              label="Inspect CoinGecko onchain & market sources"
              sources={comparison.sources.map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt }))}
            />
          </>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            Top-3 protocol comparison populates automatically alongside the weekly rotation refresh.
          </p>
        )}
      </section>

      {/* Weekly Thesis callout linked to Scorecard + Verify */}
      {latestThesis && latestThesis.payload.kind === "token" && (
        <section className="card card-navy" style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <div className="stat-label" style={{ color: "#9eb8ee" }}>
                Weekly Thesis · Stamped Forecast
              </div>
              <h2 style={{ margin: "6px 0 0", fontSize: "1.5rem", color: "#ffffff" }}>
                {latestThesis.payload.tokenName} ({latestThesis.payload.symbol.toUpperCase()}) ·{" "}
                {latestThesis.payload.sector}
              </h2>
            </div>
            {latestThesis.stamp && (
              <span className="solana-stamp">
                <span>◆</span>
                <span>Verified on Solana ({latestThesis.stamp.cluster})</span>
              </span>
            )}
          </div>

          <p style={{ margin: 0, lineHeight: 1.6 }}>
            <strong>Entry:</strong> ${latestThesis.payload.entryPriceUsd} · <strong>Target:</strong> $
            {latestThesis.payload.targetPriceUsd} · <strong>Invalidation:</strong> $
            {latestThesis.payload.invalidationPriceUsd} ({latestThesis.payload.horizonDays}d horizon)
          </p>
          <p style={{ margin: 0, lineHeight: 1.55 }}>{latestThesis.payload.bullCase}</p>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link href="/scorecard" className="btn btn-primary btn-sm">
              Track on Scorecard →
            </Link>
            <Link href={`/verify?id=${encodeURIComponent(latestThesis.id)}`} className="btn btn-sm">
              Verify Solana Memo Stamp
            </Link>
          </div>
        </section>
      )}
    </section>
  );
}
