"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ForecastRecord, SolanaCluster } from "@/lib/forecasts/schema";
import type { WeeklyPickDecision } from "@/lib/thesis/schedule";
import { CoinGeckoLogo, InstagramLogo, SolanaLogo, WhatsAppLogo, XLogo } from "./BrandLogos";

type VerifyApiResponse = {
  forecastId?: string | null;
  forecastSummary?: string;
  canonical: string | null;
  computedHash: string | null;
  storedHash: string | null;
  localIntegrityMatch: boolean | null;
  onChain: {
    verified: boolean;
    cluster: SolanaCluster;
    signature: string;
    explorerUrl: string;
    slot: number | null;
    blockTime: string | null;
    signer: string | null;
    memos: string[];
    parsedMemo: { version: string; forecastId: string; hash: string } | null;
    expectedHash: string | null;
    hashMatches: boolean | null;
    error?: string;
  } | null;
  liveNews?: { title: string; url: string; sourceName: string; postedAt: string }[];
  liveInsights?: { title: string; description: string; postedAt: string }[];
  overallVerified: boolean;
  note?: string;
  error?: string;
};

/** Converts an SVG card URL into a crisp PNG download right in the browser (ready for Instagram & X). */
async function downloadCardAsPng(svgUrl: string, filename: string, width: number, height: number) {
  const res = await fetch(svgUrl);
  const svgText = await res.text();
  const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not render card image"));
      img.src = blobUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not supported");
    ctx.drawImage(img, 0, 0, width, height);
    const pngUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function VerifyClient({
  forecasts,
  initialForecastId,
  weeklyPick,
}: {
  forecasts: ForecastRecord[];
  initialForecastId?: string;
  weeklyPick?: WeeklyPickDecision;
}) {
  const [tab, setTab] = useState<"calls" | "sector" | "thesis">("calls");
  const [mode, setMode] = useState<"logged" | "manual">("logged");
  const [selectedId, setSelectedId] = useState<string>(
    initialForecastId || forecasts.find((f) => f.stamp)?.id || forecasts[0]?.id || "",
  );
  const [payloadText, setPayloadText] = useState("");
  const [manualHash, setManualHash] = useState("");
  const [signature, setSignature] = useState("");
  const [cluster, setCluster] = useState<SolanaCluster>("mainnet-beta");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [blinkCopied, setBlinkCopied] = useState(false);
  const [result, setResult] = useState<VerifyApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedRecord = forecasts.find((f) => f.id === selectedId) ?? null;

  async function runVerify(body: Record<string, unknown>) {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as VerifyApiResponse;
      if (!res.ok) {
        setError(data.error || `Verification failed (HTTP ${res.status})`);
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialForecastId) {
      setMode("logged");
      setSelectedId(initialForecastId);
      void runVerify({ forecastId: initialForecastId });
    }
  }, [initialForecastId]);

  function handleLoggedSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    void runVerify({ forecastId: selectedId });
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = { cluster };
    if (payloadText.trim()) body.payload = payloadText.trim();
    if (manualHash.trim()) body.hash = manualHash.trim();
    if (signature.trim()) body.signature = signature.trim();
    void runVerify(body);
  }

  function loadSelectedIntoManual() {
    if (!selectedRecord) return;
    setPayloadText(JSON.stringify(selectedRecord.payload, null, 2));
    setManualHash(selectedRecord.hash);
    setSignature(selectedRecord.stamp?.signature ?? "");
    setCluster(selectedRecord.stamp?.cluster ?? "mainnet-beta");
    setMode("manual");
  }

  const activeForecastId = result?.forecastId || (mode === "logged" ? selectedId : null);
  const cardWideUrl = activeForecastId
    ? `/api/card?type=call&id=${encodeURIComponent(activeForecastId)}`
    : "/api/card?type=scorecard";
  const cardSquareUrl = `${cardWideUrl}&format=square`;

  const shareText = result?.overallVerified
    ? `Verified on Solana via Wissen: ${result.forecastSummary || "Solana research that gets graded."} Proof: ${result.onChain?.explorerUrl ?? ""} (Research only, not financial advice. Data by CoinGecko API @coingecko_api @superteam)`
    : "";
  const xShareHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  async function triggerPng(kind: "ig" | "wide") {
    setDownloading(kind);
    try {
      if (kind === "ig") {
        await downloadCardAsPng(cardSquareUrl, `wissen-${activeForecastId || "scorecard"}-instagram.png`, 1080, 1080);
      } else {
        await downloadCardAsPng(cardWideUrl, `wissen-${activeForecastId || "scorecard"}-card.png`, 1200, 630);
      }
    } finally {
      setDownloading(null);
    }
  }

  async function triggerPngUrl(svgUrl: string, filename: string, width: number, height: number, key: string) {
    setDownloading(key);
    try {
      await downloadCardAsPng(svgUrl, filename, width, height);
    } finally {
      setDownloading(null);
    }
  }

  const latestTokenCall = forecasts.find((f) => f.payload.kind === "token") ?? forecasts[0] ?? null;
  const thesisWideUrl = latestTokenCall
    ? `/api/card?type=call&id=${encodeURIComponent(latestTokenCall.id)}`
    : "/api/card?type=scorecard";
  const thesisSquareUrl = `${thesisWideUrl}&format=square`;
  const sectorWideUrl = "/api/card?type=sector";
  const sectorSquareUrl = "/api/card?type=sector&format=square";

  const sectorShareText =
    "This week's Solana Sector Rotation from Wissen: see where capital is moving across 80+ liquid Solana tokens. Data by CoinGecko API @coingecko_api @superteam";
  const thesisShareText = weeklyPick
    ? `Wissen Weekly Investment Thesis (${weeklyPick.weekKey}): ${weeklyPick.name} ($${weeklyPick.symbol.toUpperCase()}) scored across 5 live CoinGecko + DefiLlama pillars. Read all 6 slides: https://wissen-three.vercel.app/thesis (Research only, not financial advice. Data by CoinGecko API.)`
    : "Read this week's Solana Investment Thesis on Wissen. Research only, not financial advice. Data by CoinGecko API.";

  return (
    <div style={{ display: "grid", gap: 22, marginTop: 24 }}>
      {/* 3-Tab Hub: Verify & Share Anything from Wissen */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }} role="tablist" aria-label="Verify and share sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "calls"}
          className={`btn${tab === "calls" ? " btn-navy" : ""}`}
          onClick={() => setTab("calls")}
        >
          1. Verify Stamped Calls
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "sector"}
          className={`btn${tab === "sector" ? " btn-navy" : ""}`}
          onClick={() => setTab("sector")}
        >
          2. Share Weekly Rotation
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "thesis"}
          className={`btn${tab === "thesis" ? " btn-navy" : ""}`}
          onClick={() => setTab("thesis")}
        >
          3. Share Investment Thesis
        </button>
        <Link href="/share" className="btn">
          Full Digest Studio →
        </Link>
      </div>

      {/* TAB 2: Weekly Sector Rotation Share Studio */}
      {tab === "sector" && (
        <section className="card card-tint" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <div className="stat-label">Weekly Sector Rotation Card</div>
              <h2 style={{ margin: "4px 0 0", fontSize: "1.4rem" }}>Share where money is moving in Solana</h2>
            </div>
            <Link href="/issue" className="btn btn-sm">
              Read Weekly Issue →
            </Link>
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sectorWideUrl}
            alt="Wissen Weekly Sector Rotation Card"
            style={{ width: "100%", maxWidth: 680, borderRadius: 12, display: "block" }}
          />

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a
              href={`https://x.com/intent/tweet?text=${encodeURIComponent(sectorShareText)}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-navy btn-sm"
            >
              <XLogo size={14} />
              <span>Share on X</span>
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(sectorShareText)}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm"
            >
              <WhatsAppLogo size={15} />
              <span>Share on WhatsApp</span>
            </a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={downloading !== null}
              onClick={() => triggerPngUrl(sectorSquareUrl, "wissen-weekly-rotation-instagram.png", 1080, 1080, "sec-ig")}
            >
              <InstagramLogo size={15} />
              <span>{downloading === "sec-ig" ? "Preparing PNG..." : "Download Instagram Card (PNG)"}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={downloading !== null}
              onClick={() => triggerPngUrl(sectorWideUrl, "wissen-weekly-rotation-card.png", 1200, 630, "sec-wide")}
            >
              <span>{downloading === "sec-wide" ? "Preparing PNG..." : "Download Wide Card (PNG)"}</span>
            </button>
          </div>
        </section>
      )}

      {/* TAB 3: Weekly Investment Thesis 6-Slide Deck Share Studio */}
      {tab === "thesis" && (
        <section className="card card-tint" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <div className="stat-label">
                Weekly 6-Slide Investment Thesis Deck{weeklyPick ? ` · ${weeklyPick.weekKey}` : ""}
              </div>
              <h2 style={{ margin: "4px 0 0", fontSize: "1.4rem" }}>
                {weeklyPick
                  ? `Download or share ${weeklyPick.name} ($${weeklyPick.symbol.toUpperCase()}) slides`
                  : "Download or share all 6 thesis slides"}
              </h2>
            </div>
            <Link href="/thesis" className="btn btn-sm btn-primary">
              Open 6-Slide Deck &amp; Download All 6 →
            </Link>
          </div>

          <div className="grid-3" style={{ margin: 0, gap: 10 }}>
            {[
              ["01 / 06", "Cover & Verdict", "Featured Solana coin, overall score, and key highlight badges."],
              ["02 / 06", "Market Multiples", "Price, market cap, Solana DEX liquidity, 30d revenue, and P/S ratio."],
              ["03 / 06", "Big Picture & Stock/Flow", "Solana TVL, stablecoin deposits, and liquidity vs activity pairing."],
              ["04 / 06", "Relative Strength", "90-day performance vs SOL and category market-share standing."],
              ["05 / 06", "Supply & Risk Check", "Circulating vs FDV overhang, top-10 holders, and token safety flags."],
              ["06 / 06", "Verdict & Key Levels", "Starting price, reference goal, and wrong-if-below invalidation line."],
            ].map(([num, title, desc]) => (
              <Link
                key={num}
                href="/thesis"
                className="code-box"
                style={{ fontFamily: "inherit", textDecoration: "none", color: "var(--navy)", display: "grid", gap: 4 }}
              >
                <span className="stat-label" style={{ color: "var(--blue)" }}>{num}</span>
                <strong>{title}</strong>
                <span className="muted" style={{ fontSize: "0.78rem", lineHeight: 1.4 }}>{desc}</span>
              </Link>
            ))}
          </div>

          <div style={{ borderTop: "1px solid rgba(11, 31, 75, 0.14)", paddingTop: 14, display: "grid", gap: 12 }}>
            <div className="stat-label">Stamped On-Chain Proof Card (Summary)</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thesisWideUrl}
              alt="Wissen Weekly Investment Thesis Proof Card"
              style={{ width: "100%", maxWidth: 680, borderRadius: 12, display: "block" }}
            />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/thesis" className="btn btn-navy btn-sm">
                Download All 6 Slides (PNG) on /thesis →
              </Link>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(thesisShareText)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm"
              >
                <WhatsAppLogo size={15} />
                <span>Share on WhatsApp</span>
              </a>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={downloading !== null}
                onClick={() => triggerPngUrl(thesisSquareUrl, "wissen-weekly-thesis-instagram.png", 1080, 1080, "th-ig")}
              >
                <InstagramLogo size={15} />
                <span>{downloading === "th-ig" ? "Preparing PNG..." : "Download Proof Card (Instagram PNG)"}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* TAB 1: Verify Stamped Calls */}
      {tab === "calls" && (
        <>
          {/* Mode selector */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn btn-sm${mode === "logged" ? " btn-primary" : ""}`}
              onClick={() => setMode("logged")}
            >
              Check a Wissen Call
            </button>
            <button
              type="button"
              className={`btn btn-sm${mode === "manual" ? " btn-primary" : ""}`}
              onClick={() => setMode("manual")}
            >
              Tamper Test (Paste JSON)
            </button>
          </div>

      {/* Input form */}
      {mode === "logged" ? (
        <form onSubmit={handleLoggedSubmit} className="card" style={{ display: "grid", gap: 16 }}>
          <div>
            <label htmlFor="forecast-select" className="stat-label" style={{ display: "block", marginBottom: 8 }}>
              Step 1: Pick any Wissen call to verify
            </label>
            <select
              id="forecast-select"
              className="select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {forecasts.length === 0 && <option value="">No calls logged yet</option>}
              {forecasts.map((f) => {
                const name =
                  f.payload.kind === "token"
                    ? `${f.payload.tokenName} (${f.payload.symbol.toUpperCase()})`
                    : `${f.payload.sector} Sector Call`;
                return (
                  <option key={f.id} value={f.id}>
                    {name} ({f.stamp ? f.stamp.cluster : "pending"})
                  </option>
                );
              })}
            </select>
          </div>

          {selectedRecord && (
            <div className="code-box" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div>
                <strong>Digital Fingerprint (SHA-256):</strong> {selectedRecord.hash.slice(0, 32)}...
              </div>
              <div>
                <strong>Solana Stamp:</strong>{" "}
                {selectedRecord.stamp
                  ? `${selectedRecord.stamp.signature.slice(0, 32)}... (${selectedRecord.stamp.cluster})`
                  : "Pending stamp"}
              </div>
              {selectedRecord.stamp && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", paddingTop: 6, borderTop: "1px solid rgba(11, 31, 75, 0.14)", fontFamily: "inherit" }}>
                  <span className="pill pill-blue" style={{ fontSize: "0.72rem" }}>Solana Action / Blink v2.2</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={async () => {
                      const blinkEndpoint = `${window.location.origin}/api/actions/call/${encodeURIComponent(selectedRecord.id)}`;
                      await navigator.clipboard.writeText(blinkEndpoint);
                      setBlinkCopied(true);
                      setTimeout(() => setBlinkCopied(false), 1800);
                    }}
                  >
                    {blinkCopied ? "✓ Blink URL Copied" : "Copy Solana Blink URL"}
                  </button>
                  <a
                    href={`https://dial.to/?action=${encodeURIComponent(`solana-action:https://wissen-three.vercel.app/api/actions/call/${selectedRecord.id}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm"
                  >
                    Preview Live Blink on dial.to ↗
                  </a>
                </div>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" disabled={loading || !selectedId}>
              <SolanaLogo size={15} />
              <span>{loading ? "Checking Solana & Live News…" : "Verify Now"}</span>
            </button>
            {selectedRecord && (
              <button type="button" className="btn" onClick={loadSelectedIntoManual}>
                Try editing 1 digit (Tamper Test)
              </button>
            )}
          </div>
        </form>
      ) : (
        <form onSubmit={handleManualSubmit} className="card" style={{ display: "grid", gap: 14 }}>
          <div>
            <label htmlFor="payload-json" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
              Forecast JSON (change even 1 number to see how Solana catches tampering)
            </label>
            <textarea
              id="payload-json"
              className="textarea"
              placeholder='{"version":1,"kind":"token",...}'
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
            />
          </div>

          <div className="grid-2" style={{ margin: 0 }}>
            <div>
              <label htmlFor="manual-hash" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
                Expected SHA-256 fingerprint (optional if JSON provided)
              </label>
              <input
                id="manual-hash"
                className="input mono"
                placeholder="64-character hex string"
                value={manualHash}
                onChange={(e) => setManualHash(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="cluster-select" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
                Solana Network
              </label>
              <select
                id="cluster-select"
                className="select"
                value={cluster}
                onChange={(e) => setCluster(e.target.value as SolanaCluster)}
              >
                <option value="mainnet-beta">Mainnet (mainnet-beta)</option>
                <option value="devnet">Devnet (test network)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tx-sig" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
              Solana Transaction Signature
            </label>
            <input
              id="tx-sig"
              className="input mono"
              placeholder="Paste the Solana transaction signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <SolanaLogo size={15} />
              <span>{loading ? "Checking Solana…" : "Verify Against Solana"}</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="card card-navy" role="alert">
          <strong>Could not verify:</strong> {error}
        </div>
      )}

      {/* Verification Result + Share Studio */}
      {result && (
        <section className="card" aria-live="polite" style={{ display: "grid", gap: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div className="stat-label">Verification Result</div>
              <h2 style={{ margin: "6px 0 0", fontSize: "clamp(1.35rem, 4vw, 1.65rem)" }}>
                {result.overallVerified ? "100% Verified on Solana" : "Mismatch Detected"}
              </h2>
            </div>

            {result.overallVerified ? (
              <span className="solana-stamp stamp-animate">
                <SolanaLogo size={14} />
                <span>Verified · {result.onChain?.cluster === "mainnet-beta" ? "Solana Mainnet" : "Solana Devnet"}</span>
              </span>
            ) : (
              <span className="status-badge status-miss">
                <span>✕</span>
                <span>Not Verified</span>
              </span>
            )}
          </div>

          {result.note && <p className="muted" style={{ margin: 0 }}>{result.note}</p>}
          {result.onChain?.error && (
            <p style={{ margin: 0, fontWeight: 700, color: "var(--navy)" }}>Reason: {result.onChain.error}</p>
          )}

          {/* 3-check summary */}
          <div className="grid-3" style={{ margin: 0 }}>
            <div className="code-box" style={{ fontFamily: "inherit" }}>
              <div className="stat-label">1. Hash Match</div>
              <strong style={{ display: "block", marginTop: 4 }}>
                {result.onChain?.hashMatches ? "✓ Identical fingerprint" : "✕ Does not match"}
              </strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                Confirms no numbers were edited after posting.
              </span>
            </div>

            <div className="code-box" style={{ fontFamily: "inherit" }}>
              <div className="stat-label">2. Solana On-Chain Proof</div>
              <strong style={{ display: "block", marginTop: 4 }}>
                {result.onChain?.verified ? `✓ Slot ${result.onChain.slot ?? "confirmed"}` : "✕ Not found"}
              </strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                {result.onChain?.blockTime ? new Date(result.onChain.blockTime).toUTCString() : "Timestamp unavailable"}
              </span>
            </div>

            <div className="code-box" style={{ fontFamily: "inherit" }}>
              <div className="stat-label">3. Live News Check</div>
              <strong style={{ display: "block", marginTop: 4 }}>
                {result.liveNews && result.liveNews.length > 0
                  ? `✓ ${result.liveNews.length} live headlines`
                  : "Live CoinGecko check ready"}
              </strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                Cross-checked via CoinGecko /news &amp; /insights.
              </span>
            </div>
          </div>

          {/* Live News cross-check headlines */}
          {result.liveNews && result.liveNews.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div className="stat-label" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <CoinGeckoLogo size={14} />
                <span>Live News Cross-Check (CoinGecko)</span>
              </div>
              {result.liveNews.map((n) => (
                <a
                  key={n.url}
                  href={n.url}
                  target="_blank"
                  rel="noreferrer"
                  className="code-box"
                  style={{ fontFamily: "inherit", color: "var(--navy)", display: "block" }}
                >
                  <strong>{n.title} ↗</strong>
                  <div className="muted" style={{ fontSize: "0.76rem", marginTop: 3 }}>
                    {n.sourceName} · {new Date(n.postedAt).toUTCString()}
                  </div>
                </a>
              ))}
            </div>
          )}

          {/* Share unlocked once verified! */}
          {result.overallVerified && (
            <div className="card card-tint" style={{ display: "grid", gap: 14 }}>
              <div>
                <div className="stat-label">Step 2: Share This Verified Research</div>
                <h3 style={{ margin: "4px 0 0" }}>Ready for X, WhatsApp, or Instagram</h3>
              </div>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cardWideUrl}
                alt="Verified Wissen Share Card"
                style={{ width: "100%", maxWidth: 680, borderRadius: 12, display: "block" }}
              />

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a href={xShareHref} target="_blank" rel="noreferrer" className="btn btn-navy btn-sm">
                  <XLogo size={14} />
                  <span>Share on X</span>
                </a>

                <a href={waShareHref} target="_blank" rel="noreferrer" className="btn btn-sm">
                  <WhatsAppLogo size={15} />
                  <span>Share on WhatsApp</span>
                </a>

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={downloading !== null}
                  onClick={() => triggerPng("ig")}
                >
                  <InstagramLogo size={15} />
                  <span>{downloading === "ig" ? "Preparing PNG…" : "Download Instagram Card (PNG)"}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={downloading !== null}
                  onClick={() => triggerPng("wide")}
                >
                  <span>{downloading === "wide" ? "Preparing PNG…" : "Download Wide Card (PNG)"}</span>
                </button>

                {result.onChain && (
                  <a href={result.onChain.explorerUrl} target="_blank" rel="noreferrer" className="btn btn-sm">
                    <SolanaLogo size={13} />
                    <span>Solana Explorer ↗</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Technical details tucked neatly in a collapsible */}
          <details>
            <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.86rem" }}>
              View technical proof details (SHA-256 hash &amp; canonical JSON)
            </summary>
            <div className="code-box" style={{ marginTop: 8, display: "grid", gap: 6 }}>
              {result.computedHash && (
                <div>
                  <strong>SHA-256:</strong> {result.computedHash}
                </div>
              )}
              {result.onChain && (
                <div>
                  <strong>Memo Text:</strong> {result.onChain.memos.join(" | ") || "(none)"}
                </div>
              )}
              {result.canonical && (
                <div>
                  <strong>Canonical JSON:</strong> {result.canonical}
                </div>
              )}
            </div>
          </details>
        </section>
      )}
        </>
      )}
    </div>
  );
}
