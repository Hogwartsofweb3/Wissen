import Link from "next/link";
import { notFound } from "next/navigation";
import { SolanaLogo } from "@/components/BrandLogos";
import { SourceDrilldown } from "@/components/SourceBadge";
import { hashForecastPayload } from "@/lib/forecasts/hash";
import { getForecast } from "@/lib/forecasts/store";

export const dynamic = "force-dynamic";

export default async function CallDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const rec = await getForecast(id);
  if (!rec) notFound();

  const p = rec.payload;
  const st = rec.score?.status ?? "Open";
  const { canonical } = hashForecastPayload(p);
  const cardUrl = `/api/card?type=call&id=${encodeURIComponent(rec.id)}`;
  const actionUrl = `/api/actions/call/${encodeURIComponent(rec.id)}`;

  return (
    <section className="hero" style={{ paddingTop: 40, display: "grid", gap: 22 }}>
      <div>
        <Link href="/scorecard" className="btn btn-sm" style={{ marginBottom: 16 }}>
          ← Back to Scorecard
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
          <span
            className={`status-badge ${st === "Hit" ? "status-hit" : st === "Miss" ? "status-miss" : "status-open"}`}
          >
            <span>{st === "Hit" ? "✓" : st === "Miss" ? "✕" : "◷"}</span>
            <span>{st}</span>
          </span>
          <span className="pill">{p.sector}</span>
          <span className="pill pill-blue">{p.kind === "token" ? "Token Thesis" : "Sector Rotation Call"}</span>
          {rec.stamp && (
            <span className="solana-stamp stamp-animate">
              <SolanaLogo size={13} />
              <span>{rec.stamp.cluster === "mainnet-beta" ? "Solana Mainnet" : "Solana Devnet"}</span>
            </span>
          )}
        </div>

        <h1 className="page-title" style={{ marginTop: 14 }}>
          {p.kind === "token" ? (
            <>
              {p.tokenName} <em>({p.symbol.toUpperCase()})</em>
            </>
          ) : (
            <>
              {p.sector} <em>Rotation Call</em>
            </>
          )}
        </h1>
        <p className="muted mono" style={{ margin: 0, fontSize: "0.84rem" }}>
          Forecast ID: {rec.id} · Logged {new Date(p.createdAt).toUTCString()} · Expires{" "}
          {new Date(p.expiresAt).toUTCString()}
        </p>
      </div>

      {/* Main breakdown card */}
      <div className="card" style={{ display: "grid", gap: 16 }}>
        {p.kind === "token" ? (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
              <div className="code-box">
                <div className="stat-label">Entry Price</div>
                <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 800, marginTop: 4 }}>
                  ${p.entryPriceUsd}
                </div>
              </div>
              <div className="code-box">
                <div className="stat-label">Target</div>
                <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 800, marginTop: 4, color: "var(--blue)" }}>
                  ${p.targetPriceUsd}
                </div>
              </div>
              <div className="code-box">
                <div className="stat-label">Invalidation</div>
                <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 800, marginTop: 4 }}>
                  ${p.invalidationPriceUsd}
                </div>
              </div>
              <div className="code-box">
                <div className="stat-label">Latest Price</div>
                <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 800, marginTop: 4 }}>
                  {rec.score?.currentPriceUsd ? `$${rec.score.currentPriceUsd.toPrecision(5)}` : "Pending"}
                </div>
              </div>
            </div>

            <div className="grid" style={{ margin: 0 }}>
              <div>
                <div className="stat-label">Bull Case</div>
                <p style={{ margin: "6px 0 0", lineHeight: 1.6 }}>{p.bullCase}</p>
              </div>
              <div>
                <div className="stat-label">Bear Case</div>
                <p style={{ margin: "6px 0 0", lineHeight: 1.6 }}>{p.bearCase}</p>
              </div>
            </div>

            <div>
              <div className="stat-label" style={{ marginBottom: 6 }}>
                Risk Flags
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {p.riskFlags.map((flag) => (
                  <span key={flag} className="pill">
                    {flag}
                  </span>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
              <div className="code-box">
                <div className="stat-label">Baseline Share</div>
                <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 800, marginTop: 4 }}>
                  {p.baselineSharePct.toFixed(2)}%
                </div>
              </div>
              <div className="code-box">
                <div className="stat-label">Target Delta</div>
                <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 800, marginTop: 4, color: "var(--blue)" }}>
                  {p.targetDeltaPp >= 0 ? "+" : ""}
                  {p.targetDeltaPp.toFixed(2)}pp
                </div>
              </div>
              <div className="code-box">
                <div className="stat-label">Horizon</div>
                <div className="tabular" style={{ fontSize: "1.3rem", fontWeight: 800, marginTop: 4 }}>
                  {p.horizonDays} days
                </div>
              </div>
            </div>
            <div>
              <div className="stat-label">Rationale</div>
              <p style={{ margin: "6px 0 0", lineHeight: 1.6 }}>{p.rationale}</p>
            </div>
            <div>
              <div className="stat-label">Invalidation Rule</div>
              <p style={{ margin: "6px 0 0", lineHeight: 1.6 }}>{p.invalidationNote}</p>
            </div>
          </>
        )}

        <SourceDrilldown
          label="Inspect CoinGecko endpoints behind this forecast"
          sources={[...p.sources, ...(rec.score?.sources ?? [])]}
        />
      </div>

      {/* Cryptographic Proof + Solana Blink */}
      <div className="card card-tint" style={{ display: "grid", gap: 12 }}>
        <div className="stat-label">Solana Immutability Proof &amp; Blink Endpoint</div>
        <div className="code-box" style={{ display: "grid", gap: 6 }}>
          <div>
            <strong>SHA-256 Digest:</strong> {rec.hash}
          </div>
          <div>
            <strong>Memo Program:</strong> {rec.stamp?.programId ?? "Unstamped"}
          </div>
          <div>
            <strong>Transaction:</strong> {rec.stamp?.signature ?? "Not stamped yet"}
          </div>
          <div>
            <strong>Solana Action (Blink) API:</strong> {actionUrl}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} className="btn btn-primary btn-sm">
            Verify on Solana RPC →
          </Link>
          {rec.stamp && (
            <a href={rec.stamp.explorerUrl} target="_blank" rel="noreferrer" className="btn btn-sm">
              Open Solana Explorer ↗
            </a>
          )}
          <a href={actionUrl} target="_blank" rel="noreferrer" className="btn btn-sm">
            Inspect Blink JSON ↗
          </a>
        </div>

        <details>
          <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.86rem" }}>
            Canonical JSON record (exact hashed bytes)
          </summary>
          <div className="code-box" style={{ marginTop: 8 }}>
            {canonical}
          </div>
        </details>
      </div>

      {/* Shareable SVG card preview */}
      <div className="card" style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <div className="stat-label">Shareable Forecast Card</div>
            <h2 style={{ margin: "4px 0 0", fontSize: "1.3rem" }}>Ready for X, Telegram &amp; Blinks</h2>
          </div>
          <a href={cardUrl} download={`wissen-${rec.id}.svg`} className="btn btn-sm btn-navy">
            Download SVG Card ↓
          </a>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={cardUrl}
          alt={`Share card for ${rec.id}`}
          style={{ width: "100%", maxWidth: 800, borderRadius: 14, display: "block" }}
        />
      </div>

      {/* Score history timeline */}
      {rec.scoreHistory.length > 0 && (
        <div className="card" style={{ display: "grid", gap: 10 }}>
          <div className="stat-label">Grading History ({rec.scoreHistory.length})</div>
          {rec.scoreHistory.map((sc, i) => (
            <div key={`${sc.scoredAt}-${i}`} className="code-box">
              <strong>{sc.status}</strong> · {new Date(sc.scoredAt).toUTCString()}: {sc.reason}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
