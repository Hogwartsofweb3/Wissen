"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { ForecastRecord, ForecastStatus } from "@/lib/forecasts/schema";
import type { ScorecardSummary } from "@/lib/forecasts/store";
import { SolanaLogo } from "./BrandLogos";
import { SourceDrilldown } from "./SourceBadge";

type SolanaProvider = {
  isPhantom?: boolean;
  isSolflare?: boolean;
  connect: () => Promise<{ publicKey: { toString: () => string } }>;
  disconnect?: () => Promise<void>;
};

declare global {
  interface Window {
    solana?: SolanaProvider;
    solflare?: SolanaProvider;
  }
}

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

function computeSummary(records: ForecastRecord[]): ScorecardSummary {
  let stamped = 0;
  let hits = 0;
  let misses = 0;
  let open = 0;
  for (const r of records) {
    if (r.stamp) stamped++;
    const st = r.score?.status ?? "Open";
    if (st === "Hit") hits++;
    else if (st === "Miss") misses++;
    else open++;
  }
  const finalized = hits + misses;
  return {
    total: records.length,
    stamped,
    hits,
    misses,
    open,
    hitRatePct: finalized > 0 ? (hits / finalized) * 100 : null,
  };
}

function ThesisRangeBar({
  entry,
  target,
  invalidation,
  current,
  direction,
}: {
  entry: number;
  target: number;
  invalidation: number;
  current?: number;
  direction: "upside" | "downside";
}) {
  const low = Math.min(invalidation, target);
  const high = Math.max(invalidation, target);
  const span = high - low || 1;
  const pct = (v: number) => Math.max(0, Math.min(100, ((v - low) / span) * 100));
  const entryPct = pct(entry);
  const curPct = current !== undefined ? pct(current) : entryPct;
  const fillLeft = Math.min(entryPct, curPct);
  const fillWidth = Math.abs(curPct - entryPct);

  return (
    <div className="range-bar-wrap" aria-label="Thesis price progress between invalidation and target">
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.74rem", fontWeight: 700 }} className="tabular">
        <span className="muted">
          {direction === "upside" ? `Invalidation ${fmtUsd(invalidation)}` : `Target ${fmtUsd(target)}`}
        </span>
        <span style={{ color: "var(--navy)" }}>Entry {fmtUsd(entry)}</span>
        <span style={{ color: "var(--blue)" }}>
          {direction === "upside" ? `Target ${fmtUsd(target)}` : `Invalidation ${fmtUsd(invalidation)}`}
        </span>
      </div>
      <div className="range-track">
        <div className="range-fill" style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }} />
        <div className="range-entry-tick" style={{ left: `${entryPct}%` }} title={`Entry ${fmtUsd(entry)}`} />
        <div
          className="range-pin"
          style={{ left: `${curPct}%` }}
          title={current !== undefined ? `Latest ${fmtUsd(current)}` : `Entry ${fmtUsd(entry)}`}
        />
      </div>
    </div>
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
  const [personalOnly, setPersonalOnly] = useState(false);
  const [showWalletPanel, setShowWalletPanel] = useState(false);

  // Wallet-connected personal scorecard state (SPEC Section 10 stretch)
  const [walletAddr, setWalletAddr] = useState<string | null>(null);
  const [watchInput, setWatchInput] = useState("");
  const [walletError, setWalletError] = useState<string | null>(null);
  const [followedIds, setFollowedIds] = useState<string[]>([]);
  const [onChainSynced, setOnChainSynced] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [liveScores, setLiveScores] = useState<Record<string, NonNullable<ForecastRecord["score"]>>>({});
  const [checkingLive, setCheckingLive] = useState(false);
  const [liveCheckedAt, setLiveCheckedAt] = useState<string | null>(null);

  async function refreshLiveReality() {
    setCheckingLive(true);
    try {
      const res = await fetch("/api/scorecard/live");
      const json = await res.json();
      if (res.ok && json.liveScores) {
        setLiveScores(json.liveScores);
        setLiveCheckedAt(json.checkedAt);
      }
    } finally {
      setCheckingLive(false);
    }
  }

  // Persist local follows per wallet address + sync any on-chain `wissen:follow:v1` memos
  useEffect(() => {
    if (!walletAddr) {
      setFollowedIds([]);
      setOnChainSynced(false);
      return;
    }
    const key = `wissen:follows:${walletAddr}`;
    let local: string[] = [];
    try {
      const saved = localStorage.getItem(key);
      if (saved) local = JSON.parse(saved) as string[];
    } catch {
      local = [];
    }
    setFollowedIds(local);

    let cancelled = false;
    fetch(`/api/wallet/follows?address=${encodeURIComponent(walletAddr)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { followedIds?: string[] } | null) => {
        if (cancelled || !json?.followedIds) return;
        const merged = [...new Set([...local, ...json.followedIds])];
        setFollowedIds(merged);
        setOnChainSynced(true);
        try {
          localStorage.setItem(key, JSON.stringify(merged));
        } catch {
          // ignore storage quota
        }
      })
      .catch(() => {
        if (!cancelled) setOnChainSynced(false);
      });

    return () => {
      cancelled = true;
    };
  }, [walletAddr]);

  async function connectBrowserWallet() {
    setWalletError(null);
    const provider = window.solana || window.solflare;
    if (!provider) {
      setWalletError("No Phantom or Solflare extension detected. Paste any Solana address below to preview your Personal Scorecard.");
      return;
    }
    try {
      const resp = await provider.connect();
      setWalletAddr(resp.publicKey.toString());
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Wallet connection cancelled.");
    }
  }

  function disconnectWallet() {
    void window.solana?.disconnect?.();
    setWalletAddr(null);
    setPersonalOnly(false);
    setWalletError(null);
  }

  function applyWatchAddress(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = watchInput.trim();
    if (cleaned.length < 32 || cleaned.length > 48) {
      setWalletError("Enter a valid base58 Solana wallet address (32–44 characters).");
      return;
    }
    setWalletError(null);
    setWalletAddr(cleaned);
  }

  function toggleFollow(id: string) {
    if (!walletAddr) return;
    const next = followedIds.includes(id) ? followedIds.filter((x) => x !== id) : [...followedIds, id];
    setFollowedIds(next);
    try {
      localStorage.setItem(`wissen:follows:${walletAddr}`, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  async function copyBlinkUrl(id: string) {
    const blinkUrl = `${window.location.origin}/api/actions/call/${encodeURIComponent(id)}`;
    await navigator.clipboard.writeText(blinkUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
  }

  const followedSet = useMemo(() => new Set(followedIds), [followedIds]);
  const personalRecords = useMemo(
    () => forecasts.filter((f) => followedSet.has(f.id)),
    [forecasts, followedSet],
  );
  const activeSummary = personalOnly && walletAddr ? computeSummary(personalRecords) : summary;

  const visible = forecasts.filter((r) => {
    if (personalOnly && walletAddr && !followedSet.has(r.id)) return false;
    const st = r.score?.status ?? "Open";
    if (filterStatus !== "All" && st !== filterStatus) return false;
    if (filterKind !== "all" && r.payload.kind !== filterKind) return false;
    return true;
  });

  return (
    <div>
      {/* Calm 3-stat summary strip */}
      <section className="grid-3" style={{ marginTop: 20 }} aria-label="Scorecard summary">
        <div className="card card-navy">
          <div className="stat-label" style={{ color: "#9eb8ee" }}>
            {personalOnly ? "Personal Hit Rate" : "Track Record"}
          </div>
          <div className="stat-value tabular">
            {activeSummary.hitRatePct === null ? `${activeSummary.open} Open` : `${activeSummary.hitRatePct.toFixed(1)}%`}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem", color: "#c9d9f7" }}>
            {activeSummary.hits} Hit · {activeSummary.misses} Miss · {activeSummary.open} Open
          </p>
        </div>

        <div className="card card-tint">
          <div className="stat-label">Solana Mainnet Stamps</div>
          <div className="stat-value tabular">
            {activeSummary.stamped} / {activeSummary.total}
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            Locked on-chain before results play out
          </p>
        </div>

        <div className="card">
          <div className="stat-label">Accountability Rule</div>
          <div className="stat-value" style={{ fontSize: "1.35rem", marginTop: 10 }}>
            Never edited.
          </div>
          <p className="muted" style={{ margin: "6px 0 0", fontSize: "0.82rem" }}>
            Scored automatically against live CoinGecko prices
          </p>
        </div>
      </section>

      {/* Clean single-row filter + action bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          margin: "22px 0 18px",
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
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
          {(
            [
              ["all", "All types"],
              ["token", "Coins"],
              ["sector", "Sectors"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`btn btn-sm${filterKind === k ? " btn-navy" : ""}`}
              onClick={() => setFilterKind(k)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={refreshLiveReality}
            disabled={checkingLive}
          >
            {checkingLive ? "Checking live prices..." : "Refresh Live Reality"}
          </button>
          <button
            type="button"
            className={`btn btn-sm${showWalletPanel || walletAddr ? " btn-navy" : ""}`}
            onClick={() => setShowWalletPanel((v) => !v)}
          >
            {walletAddr ? `Watchlist (${followedIds.length})` : "Personal Watchlist"}
          </button>
          {liveCheckedAt && (
            <span className="muted tabular" style={{ fontSize: "0.74rem" }}>
              Updated {new Date(liveCheckedAt).toLocaleTimeString()}
            </span>
          )}
        </div>
      </div>

      {/* Collapsible Personal Wallet Watchlist */}
      {showWalletPanel && (
        <section className="card card-tint" style={{ marginBottom: 20, display: "grid", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div className="stat-label">Personal Watchlist · Solana Wallet Sync</div>
              {walletAddr ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
                  <span className="mono" style={{ fontWeight: 700, fontSize: "0.86rem" }}>
                    {walletAddr.slice(0, 6)}...{walletAddr.slice(-6)}
                  </span>
                  <span className="pill pill-blue tabular">{followedIds.length} followed</span>
                  {onChainSynced && <span className="pill">Synced on-chain Memos</span>}
                </div>
              ) : (
                <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.86rem" }}>
                  Connect Phantom or Solflare (or watch any Solana address) to follow specific calls.
                </p>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {walletAddr ? (
                <>
                  <button
                    type="button"
                    className={`btn btn-sm${personalOnly ? " btn-primary" : ""}`}
                    onClick={() => setPersonalOnly((v) => !v)}
                  >
                    {personalOnly ? "Showing Watchlist ✓" : "Filter to Watchlist"}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={disconnectWallet}>
                    Disconnect
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-sm btn-navy" onClick={connectBrowserWallet}>
                  Connect Solana Wallet
                </button>
              )}
            </div>
          </div>

          {!walletAddr && (
            <form onSubmit={applyWatchAddress} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                className="input mono"
                style={{ flex: "1 1 280px", padding: "8px 12px", fontSize: "0.82rem" }}
                placeholder="Or paste any Solana wallet address..."
                value={watchInput}
                onChange={(e) => setWatchInput(e.target.value)}
              />
              <button type="submit" className="btn btn-sm">
                Watch Address
              </button>
            </form>
          )}

          {walletError && (
            <p style={{ margin: 0, fontSize: "0.82rem", fontWeight: 700, color: "var(--navy)" }}>{walletError}</p>
          )}
        </section>
      )}

      {/* Forecast list */}
      {visible.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "40px 24px" }}>
          <h3 style={{ margin: "0 0 8px" }}>
            {personalOnly ? "No calls in your personal watchlist yet." : "No forecasts match this filter yet."}
          </h3>
          <p className="muted" style={{ margin: 0 }}>
            {personalOnly
              ? "Switch off Watchlist filter and click Follow on any call to track it here."
              : "Forecasts appear here as soon as they are logged and stamped on Solana."}
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 20 }}>
          {visible.map((rec) => {
            const activeScore = liveScores[rec.id] ?? rec.score;
            const st = activeScore?.status ?? "Open";
            const p = rec.payload;
            const isFollowed = followedSet.has(rec.id);

            return (
              <article key={rec.id} className="card card-lift" style={{ display: "grid", gap: 14 }}>
                {/* Calm Header row */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <StatusPill status={st} />
                    <span className="pill">{p.sector}</span>
                    <span className="pill pill-blue">{p.kind === "token" ? "Coin Call" : "Sector Call"}</span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    {walletAddr && (
                      <button
                        type="button"
                        className={`btn btn-sm${isFollowed ? " btn-navy" : ""}`}
                        onClick={() => toggleFollow(rec.id)}
                      >
                        {isFollowed ? "★ Following" : "☆ Follow"}
                      </button>
                    )}

                    {rec.stamp ? (
                      <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} style={{ textDecoration: "none" }}>
                        <span className="solana-stamp">
                          <SolanaLogo size={13} />
                          <span>{rec.stamp.cluster === "mainnet-beta" ? "Solana Mainnet" : "Solana Devnet"}</span>
                        </span>
                      </Link>
                    ) : (
                      <span className="pill">Unstamped draft</span>
                    )}
                  </div>
                </div>

                {/* Title & Expectation vs Reality */}
                {p.kind === "token" ? (
                  <div style={{ display: "grid", gap: 14 }}>
                    <h2 style={{ margin: 0, fontSize: "1.4rem", letterSpacing: "-0.02em" }}>
                      <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} style={{ color: "var(--navy)" }}>
                        {p.tokenName} ({p.symbol.toUpperCase()})
                      </Link>{" "}
                      <span className="muted" style={{ fontWeight: 500, fontSize: "0.96rem" }}>
                        · {p.horizonDays}-day window
                      </span>
                    </h2>

                    <div className="grid-2" style={{ margin: 0 }}>
                      <div className="code-box" style={{ fontFamily: "inherit", display: "grid", gap: 6 }}>
                        <div className="stat-label">Expectation (Locked on Solana)</div>
                        <div className="tabular" style={{ fontSize: "1.02rem", fontWeight: 800, color: "var(--navy)" }}>
                          Reach {fmtUsd(p.targetPriceUsd)} within {p.horizonDays} days
                        </div>
                        <div className="muted tabular" style={{ fontSize: "0.82rem" }}>
                          Start: {fmtUsd(p.entryPriceUsd)} · Wrong if below {fmtUsd(p.invalidationPriceUsd)}
                        </div>
                      </div>

                      <div
                        className="code-box"
                        style={{
                          fontFamily: "inherit",
                          display: "grid",
                          gap: 6,
                          background: "var(--blue-tint)",
                          borderColor: "var(--blue)",
                        }}
                      >
                        <div className="stat-label" style={{ color: "var(--blue)" }}>
                          Reality (Live CoinGecko Price)
                        </div>
                        <div className="tabular" style={{ fontSize: "1.02rem", fontWeight: 800, color: "var(--navy)" }}>
                          {activeScore?.currentPriceUsd ? fmtUsd(activeScore.currentPriceUsd) : "Pending"}{" "}
                          {activeScore?.returnPct !== undefined && (
                            <span style={{ color: "var(--blue)" }}>({fmtPct(activeScore.returnPct)})</span>
                          )}
                        </div>
                        <div className="muted" style={{ fontSize: "0.82rem" }}>
                          Verdict: <strong style={{ color: "var(--navy)" }}>{st}</strong>
                          {activeScore ? ` · Checked ${new Date(activeScore.scoredAt).toISOString().slice(0, 10)}` : ""}
                        </div>
                      </div>
                    </div>

                    <ThesisRangeBar
                      entry={p.entryPriceUsd}
                      target={p.targetPriceUsd}
                      invalidation={p.invalidationPriceUsd}
                      current={activeScore?.currentPriceUsd}
                      direction={p.direction}
                    />
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 14 }}>
                    <h2 style={{ margin: 0, fontSize: "1.4rem", letterSpacing: "-0.02em" }}>
                      <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} style={{ color: "var(--navy)" }}>
                        {p.sector} sector {p.expectedDirection === "gain" ? "market-share gain" : "market-share drop"}
                      </Link>{" "}
                      <span className="muted" style={{ fontWeight: 500, fontSize: "0.96rem" }}>
                        · {p.horizonDays}-day window
                      </span>
                    </h2>

                    <div className="grid-2" style={{ margin: 0 }}>
                      <div className="code-box" style={{ fontFamily: "inherit", display: "grid", gap: 6 }}>
                        <div className="stat-label">Expectation (Locked on Solana)</div>
                        <div className="tabular" style={{ fontSize: "1.02rem", fontWeight: 800, color: "var(--navy)" }}>
                          {p.sector} gains {fmtPp(p.targetDeltaPp)} market share in {p.horizonDays} days
                        </div>
                        <div className="muted tabular" style={{ fontSize: "0.82rem" }}>
                          Starting share: {p.baselineSharePct.toFixed(2)}%
                        </div>
                      </div>

                      <div
                        className="code-box"
                        style={{
                          fontFamily: "inherit",
                          display: "grid",
                          gap: 6,
                          background: "var(--blue-tint)",
                          borderColor: "var(--blue)",
                        }}
                      >
                        <div className="stat-label" style={{ color: "var(--blue)" }}>
                          Reality (Live Grading)
                        </div>
                        <div className="tabular" style={{ fontSize: "1.02rem", fontWeight: 800, color: "var(--navy)" }}>
                          {activeScore?.actualDeltaPp !== undefined ? fmtPp(activeScore.actualDeltaPp) : "Tracking live (7d window)"}
                        </div>
                        <div className="muted" style={{ fontSize: "0.82rem" }}>
                          Verdict: <strong style={{ color: "var(--navy)" }}>{st}</strong> · Grades on {p.expiresAt.slice(0, 10)}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Clean Action Row */}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <Link href={`/scorecard/${encodeURIComponent(rec.id)}`} className="btn btn-sm btn-primary">
                    Open Call Detail →
                  </Link>
                  <Link href={`/verify?id=${encodeURIComponent(rec.id)}`} className="btn btn-sm">
                    Verify &amp; Share
                  </Link>
                  {rec.stamp && (
                    <a href={rec.stamp.explorerUrl} target="_blank" rel="noreferrer" className="btn btn-sm">
                      Solana Explorer ↗
                    </a>
                  )}
                </div>

                {/* Collapsible Details Drawer (keeps Scorecard calm and scannable) */}
                <details style={{ borderTop: "1px solid rgba(11, 31, 75, 0.14)", paddingTop: 10 }}>
                  <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.84rem", color: "var(--navy)" }}>
                    Read thesis notes, risk flags &amp; proof details
                  </summary>
                  <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
                    {p.kind === "token" ? (
                      <>
                        <div className="grid" style={{ margin: 0 }}>
                          <div>
                            <div className="stat-label">Bull Case</div>
                            <p style={{ margin: "4px 0 0", lineHeight: 1.55, fontSize: "0.9rem" }}>{p.bullCase}</p>
                          </div>
                          <div>
                            <div className="stat-label">Bear Case</div>
                            <p style={{ margin: "4px 0 0", lineHeight: 1.55, fontSize: "0.9rem" }}>{p.bearCase}</p>
                          </div>
                        </div>
                        {p.riskFlags.length > 0 && (
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {p.riskFlags.map((flag) => (
                              <span key={flag} className="pill">
                                {flag}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <p style={{ margin: 0, lineHeight: 1.55, fontSize: "0.9rem" }}>{p.rationale}</p>
                        <p className="muted" style={{ margin: 0, fontSize: "0.86rem" }}>
                          <strong>Invalidation:</strong> {p.invalidationNote}
                        </p>
                      </>
                    )}

                    {rec.score && (
                      <p style={{ margin: 0, fontSize: "0.86rem" }}>
                        <strong>Grading note:</strong> {rec.score.reason}
                      </p>
                    )}

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <span className="mono muted" style={{ fontSize: "0.75rem" }}>
                        ID: {rec.id} · SHA-256: {rec.hash.slice(0, 12)}...{rec.hash.slice(-6)}
                      </span>
                      <button
                        type="button"
                        className="source-trigger"
                        style={{ minHeight: 28, padding: "2px 8px", fontSize: "0.72rem" }}
                        onClick={async () => {
                          await navigator.clipboard.writeText(rec.hash);
                          setCopiedId(`hash-${rec.id}`);
                          setTimeout(() => setCopiedId((cur) => (cur === `hash-${rec.id}` ? null : cur)), 1600);
                        }}
                      >
                        {copiedId === `hash-${rec.id}` ? "✓ Hash copied" : "Copy SHA-256"}
                      </button>
                      <button
                        type="button"
                        className="source-trigger"
                        style={{ minHeight: 28, padding: "2px 8px", fontSize: "0.72rem" }}
                        onClick={() => copyBlinkUrl(rec.id)}
                      >
                        {copiedId === rec.id ? "✓ Blink copied" : "Copy Blink URL"}
                      </button>
                    </div>

                    <SourceDrilldown
                      label="Inspect CoinGecko data sources"
                      sources={[...p.sources, ...(rec.score?.sources ?? [])]}
                      note="Entry levels and grading checks are computed strictly in code from CoinGecko responses."
                    />
                  </div>
                </details>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
