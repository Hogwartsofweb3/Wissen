"use client";

import Link from "next/link";
import { useState } from "react";
import type { ForecastRecord } from "@/lib/forecasts/schema";
import type { TweetItem } from "@/lib/export/digest";
import { InstagramLogo, XLogo } from "./BrandLogos";

async function svgUrlToPngBlob(svgUrl: string, width: number, height: number): Promise<Blob> {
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
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed"))), "image/png");
    });
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function ShareStudioClient({
  tweetsDefault,
  tweetsTagged,
  emailDigest,
  forecasts,
}: {
  tweetsDefault: TweetItem[];
  tweetsTagged: TweetItem[];
  emailDigest: string;
  forecasts: ForecastRecord[];
}) {
  const [includeTags, setIncludeTags] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const tweets = includeTags ? tweetsTagged : tweetsDefault;

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
  }

  async function downloadPng(key: string, svgUrl: string, filename: string, w: number, h: number) {
    setBusyKey(key);
    setNotice(null);
    try {
      const png = await svgUrlToPngBlob(svgUrl, w, h);
      const url = URL.createObjectURL(png);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(`Saved ${filename}`);
    } finally {
      setBusyKey(null);
    }
  }

  async function shareCardToX(key: string, svgUrl: string, caption: string) {
    setBusyKey(key);
    setNotice(null);
    const xUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(caption)}`;
    try {
      const png = await svgUrlToPngBlob(svgUrl, 1200, 630);
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
        setNotice("Card image copied! Press Ctrl+V in X to attach it.");
      } catch {
        const url = URL.createObjectURL(png);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${key}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setNotice("Card PNG downloaded! Attach it in X.");
      }
      window.open(xUrl, "_blank", "noopener,noreferrer");
    } finally {
      setBusyKey(null);
    }
  }

  function downloadMarkdownDigest() {
    const blob = new Blob([emailDigest], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wissen-weekly-digest-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div style={{ display: "grid", gap: 26, marginTop: 26 }}>
      {notice && (
        <div className="card card-tint" role="status" style={{ padding: "12px 16px", fontWeight: 700, color: "var(--blue)" }}>
          {notice}
        </div>
      )}

      {/* Ready-to-Post PNG Card Gallery */}
      <section className="card" style={{ display: "grid", gap: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill pill-blue">Ready-to-Post PNG Cards</span>
            <h2 style={{ margin: "8px 0 4px", fontSize: "1.45rem" }}>
              Scorecard &amp; 7-Day Market Share Cards
            </h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
              Download crisp PNGs for X, Instagram, or Telegram, or jump straight to any live module to export its full card.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href="/thesis" className="btn btn-sm btn-primary">
              Export 6-Slide Thesis →
            </Link>
            <Link href="/spotlights" className="btn btn-sm">
              Export Spotlights →
            </Link>
          </div>
        </div>

        <div className="grid-2" style={{ margin: 0 }}>
          {/* Public Scorecard Card */}
          <div className="card card-tint" style={{ display: "grid", gap: 12 }}>
            <div className="stat-label">Public Scorecard Badge</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/card?type=scorecard"
              alt="Wissen Public Scorecard Share Card"
              style={{ width: "100%", borderRadius: 12, display: "block" }}
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={busyKey !== null}
                onClick={() =>
                  shareCardToX(
                    "sc-x",
                    "/api/card?type=scorecard",
                    "Wissen Public Solana Scorecard: every call is locked on Solana Mainnet and graded publicly against live CoinGecko prices. Data by CoinGecko API @coingecko_api @superteam",
                  )
                }
              >
                <XLogo size={13} />
                <span>{busyKey === "sc-x" ? "Preparing..." : "Share Card on X"}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busyKey !== null}
                onClick={() => downloadPng("sc-png", "/api/card?type=scorecard", "wissen-scorecard.png", 1200, 630)}
              >
                Download PNG
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busyKey !== null}
                onClick={() =>
                  downloadPng("sc-ig", "/api/card?type=scorecard&format=square", "wissen-scorecard-instagram.png", 1080, 1080)
                }
              >
                <InstagramLogo size={14} />
                <span>Square PNG</span>
              </button>
            </div>
          </div>

          {/* Sector of the Week Card */}
          <div className="card card-tint" style={{ display: "grid", gap: 12 }}>
            <div className="stat-label">7-Day Market Share Rotation Card</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/card?type=sector"
              alt="Wissen 7-Day Market Share Rotation Card"
              style={{ width: "100%", borderRadius: 12, display: "block" }}
            />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={busyKey !== null}
                onClick={() =>
                  shareCardToX(
                    "sec-x",
                    "/api/card?type=sector",
                    "Where money is moving on Solana this week: 7-day market share rotation data across 80+ liquid Solana coins. Card attached. Data by CoinGecko API @coingecko_api @superteam",
                  )
                }
              >
                <XLogo size={13} />
                <span>{busyKey === "sec-x" ? "Preparing..." : "Share Card on X"}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busyKey !== null}
                onClick={() => downloadPng("sec-png", "/api/card?type=sector", "wissen-weekly-rotation.png", 1200, 630)}
              >
                Download PNG
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busyKey !== null}
                onClick={() =>
                  downloadPng("sec-ig", "/api/card?type=sector&format=square", "wissen-weekly-rotation-instagram.png", 1080, 1080)
                }
              >
                <InstagramLogo size={14} />
                <span>Square PNG</span>
              </button>
            </div>
          </div>
        </div>

        {forecasts.length > 0 && (
          <div style={{ display: "grid", gap: 10, paddingTop: 6, borderTop: "1px solid rgba(11, 31, 75, 0.14)" }}>
            <div className="stat-label">Stamped Solana Mainnet Call Cards (PNG)</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {forecasts.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="btn btn-sm"
                  disabled={busyKey !== null}
                  onClick={() =>
                    downloadPng(
                      `call-${f.id}`,
                      `/api/card?type=call&id=${encodeURIComponent(f.id)}`,
                      `wissen-${f.id}.png`,
                      1200,
                      630,
                    )
                  }
                >
                  Download {f.id} (PNG) ↓
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* One-Click X Thread Export */}
      <section className="card" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
          <div>
            <span className="pill pill-navy">Human-Approved Export</span>
            <h2 style={{ margin: "8px 0 4px", fontSize: "1.45rem" }}>Weekly X Thread</h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
              Every tweet is built from live computed numbers. Copy the full thread or post any tweet directly to X.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`btn btn-sm${includeTags ? " btn-navy" : ""}`}
              onClick={() => setIncludeTags((v) => !v)}
            >
              {includeTags ? "✓ Tagging @coingecko_api & @superteam" : "Add hackathon tags"}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => copy("all-tweets", tweets.map((t) => t.text).join("\n\n---\n\n"))}
            >
              {copiedKey === "all-tweets" ? "✓ Copied full thread" : "Copy full thread"}
            </button>
            {tweets[0] && (
              <a
                href={`https://x.com/intent/tweet?text=${encodeURIComponent(tweets[0].text)}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-navy"
              >
                <XLogo size={12} />
                <span>Share Thread on X</span>
              </a>
            )}
          </div>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          {tweets.map((t) => (
            <div key={t.index} className="code-box" style={{ display: "grid", gap: 8, fontFamily: "inherit" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <span className="stat-label">Tweet {t.index}</span>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span className={`pill tabular ${t.overLimit ? "pill-navy" : ""}`} style={{ fontSize: "0.72rem" }}>
                    {t.chars} / 280 chars
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => copy(`t-${t.index}`, t.text)}
                  >
                    {copiedKey === `t-${t.index}` ? "✓ Copied" : "Copy"}
                  </button>
                  <a
                    href={`https://x.com/intent/tweet?text=${encodeURIComponent(t.text)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm btn-navy"
                  >
                    <XLogo size={12} />
                    <span>Post</span>
                  </a>
                </div>
              </div>
              <div style={{ whiteSpace: "pre-wrap", fontSize: "0.9rem", lineHeight: 1.55 }}>{t.text}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Weekly Newsletter Digest */}
      <section className="card" style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill">Weekly Newsletter Digest</span>
            <h2 style={{ margin: "8px 0 0", fontSize: "1.4rem" }}>Ready-to-Send Markdown Digest</h2>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a
              href={`https://x.com/intent/tweet?text=${encodeURIComponent(
                `Wissen Weekly Solana Research Digest: ${tweets[0]?.text.slice(0, 175) ?? "Live Solana sector rotation, 6-slide investment thesis, and Solana Mainnet graded calls."} Read full digest: https://wissen-three.vercel.app/share`,
              )}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm btn-navy"
            >
              <XLogo size={12} />
              <span>Share Digest on X</span>
            </a>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => copy("digest", emailDigest)}
            >
              {copiedKey === "digest" ? "✓ Copied Markdown" : "Copy Markdown"}
            </button>
            <button type="button" className="btn btn-sm" onClick={downloadMarkdownDigest}>
              Download .md File ↓
            </button>
          </div>
        </div>

        <pre className="code-box" style={{ margin: 0, whiteSpace: "pre-wrap", maxHeight: 360, overflowY: "auto" }}>
          {emailDigest}
        </pre>
      </section>
    </div>
  );
}
