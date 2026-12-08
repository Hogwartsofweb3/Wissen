"use client";

import { useEffect, useState } from "react";
import type { ForecastRecord, SolanaCluster } from "@/lib/forecasts/schema";

type VerifyApiResponse = {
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
  overallVerified: boolean;
  note?: string;
  error?: string;
};

export function VerifyClient({
  forecasts,
  initialForecastId,
}: {
  forecasts: ForecastRecord[];
  initialForecastId?: string;
}) {
  const [mode, setMode] = useState<"logged" | "manual">("logged");
  const [selectedId, setSelectedId] = useState<string>(
    initialForecastId || forecasts.find((f) => f.stamp)?.id || forecasts[0]?.id || "",
  );
  const [payloadText, setPayloadText] = useState("");
  const [manualHash, setManualHash] = useState("");
  const [signature, setSignature] = useState("");
  const [cluster, setCluster] = useState<SolanaCluster>("devnet");
  const [loading, setLoading] = useState(false);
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

  // Auto-verify if navigated from Scorecard with ?id=...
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
    setCluster(selectedRecord.stamp?.cluster ?? "devnet");
    setMode("manual");
  }

  return (
    <div style={{ display: "grid", gap: 24, marginTop: 28 }}>
      {/* Mode selector */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          className={`btn${mode === "logged" ? " btn-navy" : ""}`}
          onClick={() => setMode("logged")}
        >
          Verify a logged forecast
        </button>
        <button
          type="button"
          className={`btn${mode === "manual" ? " btn-navy" : ""}`}
          onClick={() => setMode("manual")}
        >
          Paste JSON / hash &amp; signature
        </button>
      </div>

      {/* Input form */}
      {mode === "logged" ? (
        <form onSubmit={handleLoggedSubmit} className="card" style={{ display: "grid", gap: 16 }}>
          <div>
            <label htmlFor="forecast-select" className="stat-label" style={{ display: "block", marginBottom: 8 }}>
              Select a Wissen forecast
            </label>
            <select
              id="forecast-select"
              className="select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {forecasts.length === 0 && <option value="">No forecasts logged yet</option>}
              {forecasts.map((f) => {
                const name =
                  f.payload.kind === "token"
                    ? `${f.payload.symbol.toUpperCase()} (${f.payload.sector})`
                    : `Sector: ${f.payload.sector}`;
                return (
                  <option key={f.id} value={f.id}>
                    {f.id} — {name} {f.stamp ? `[stamped on ${f.stamp.cluster}]` : "[unstamped]"}
                  </option>
                );
              })}
            </select>
          </div>

          {selectedRecord && (
            <div className="code-box">
              <div>
                <strong>Stored SHA-256:</strong> {selectedRecord.hash}
              </div>
              <div>
                <strong>Solana Tx:</strong>{" "}
                {selectedRecord.stamp
                  ? `${selectedRecord.stamp.signature} (${selectedRecord.stamp.cluster})`
                  : "Not stamped yet"}
              </div>
            </div>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" className="btn btn-primary" disabled={loading || !selectedId}>
              {loading ? "Checking Solana RPC…" : "Recompute hash & verify on-chain"}
            </button>
            {selectedRecord && (
              <button type="button" className="btn" onClick={loadSelectedIntoManual}>
                Edit / tamper test in manual mode
              </button>
            )}
          </div>
        </form>
      ) : (
        <form onSubmit={handleManualSubmit} className="card" style={{ display: "grid", gap: 14 }}>
          <div>
            <label htmlFor="payload-json" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
              Forecast JSON payload (optional — change even 1 character to test tamper detection)
            </label>
            <textarea
              id="payload-json"
              className="textarea"
              placeholder='{"version":1,"kind":"token",...}'
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
            />
          </div>

          <div className="grid" style={{ margin: 0 }}>
            <div>
              <label htmlFor="manual-hash" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
                Expected SHA-256 hash (optional if JSON provided)
              </label>
              <input
                id="manual-hash"
                className="input mono"
                placeholder="64-character lowercase hex"
                value={manualHash}
                onChange={(e) => setManualHash(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="cluster-select" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
                Solana cluster
              </label>
              <select
                id="cluster-select"
                className="select"
                value={cluster}
                onChange={(e) => setCluster(e.target.value as SolanaCluster)}
              >
                <option value="devnet">devnet</option>
                <option value="mainnet-beta">mainnet-beta</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tx-sig" className="stat-label" style={{ display: "block", marginBottom: 6 }}>
              Solana Memo transaction signature
            </label>
            <input
              id="tx-sig"
              className="input mono"
              placeholder="Base58 Solana transaction signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Checking Solana RPC…" : "Verify against Solana"}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="card card-navy" role="alert">
          <strong>Verification error:</strong> {error}
        </div>
      )}

      {/* Verification output */}
      {result && (
        <section className="card" aria-live="polite" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div className="stat-label">Verification Result</div>
              <h2 style={{ margin: "6px 0 0", fontSize: "1.6rem" }}>
                {result.overallVerified ? "Cryptographic Match Confirmed" : "Not Verified / Mismatch"}
              </h2>
            </div>

            {result.overallVerified ? (
              <span className="solana-stamp stamp-animate">
                <span>◆</span>
                <span>Verified on Solana · {result.onChain?.cluster}</span>
              </span>
            ) : (
              <span className="status-badge status-miss">
                <span>✕</span>
                <span>Mismatch / Unverified</span>
              </span>
            )}
          </div>

          {result.note && <p className="muted" style={{ margin: 0 }}>{result.note}</p>}
          {result.onChain?.error && (
            <p style={{ margin: 0, fontWeight: 700, color: "var(--navy)" }}>Detail: {result.onChain.error}</p>
          )}

          <div style={{ display: "grid", gap: 10 }}>
            {result.computedHash && (
              <div className="code-box">
                <strong>Recomputed SHA-256:</strong> {result.computedHash}
              </div>
            )}

            {result.onChain && (
              <div className="code-box" style={{ display: "grid", gap: 4 }}>
                <div>
                  <strong>On-chain Memo:</strong> {result.onChain.memos.join(" | ") || "(none)"}
                </div>
                <div>
                  <strong>Cluster / Slot:</strong> {result.onChain.cluster} · slot{" "}
                  <span className="tabular">{result.onChain.slot ?? "—"}</span> · block time{" "}
                  <span className="tabular">{result.onChain.blockTime ?? "—"}</span>
                </div>
                <div>
                  <strong>Signer:</strong> {result.onChain.signer ?? "—"}
                </div>
                <div>
                  <strong>Hash matches Memo:</strong>{" "}
                  {result.onChain.hashMatches === null
                    ? "No expected hash supplied"
                    : result.onChain.hashMatches
                      ? "YES — identical 256-bit digest"
                      : "NO — payload was modified or wrong transaction"}
                </div>
              </div>
            )}

            {result.canonical && (
              <details>
                <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.88rem" }}>
                  Inspect canonical JSON string (exact bytes hashed with SHA-256)
                </summary>
                <div className="code-box" style={{ marginTop: 8 }}>
                  {result.canonical}
                </div>
              </details>
            )}
          </div>

          {result.onChain && (
            <div>
              <a href={result.onChain.explorerUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                Inspect transaction on Solana Explorer ↗
              </a>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
