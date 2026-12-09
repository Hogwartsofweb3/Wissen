"use client";

import { useState } from "react";
import type { ForecastRecord } from "@/lib/forecasts/schema";
import type { TweetItem } from "@/lib/export/digest";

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
  const tweets = includeTags ? tweetsTagged : tweetsDefault;

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
  }

  return (
    <div style={{ display: "grid", gap: 26, marginTop: 26 }}>
      {/* Share Cards Gallery */}
      <section className="card" style={{ display: "grid", gap: 18 }}>
        <div>
          <span className="pill pill-blue">Vector Share Cards</span>
          <h2 style={{ margin: "8px 0 4px", fontSize: "1.45rem" }}>
            Hit-Rate Badge &amp; Sector of the Week
          </h2>
          <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>
            Generated live from computed metrics with CoinGecko attribution and Solana Memo stamp badges.
          </p>
        </div>

        <div className="grid" style={{ margin: 0 }}>
          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="stat-label">Public Scorecard Badge</span>
              <a href="/api/card?type=scorecard" download="wissen-scorecard.svg" className="btn btn-sm">
                Download SVG ↓
              </a>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/card?type=scorecard"
              alt="Wissen Public Scorecard Share Card"
              style={{ width: "100%", borderRadius: 12 }}
            />
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="stat-label">Sector of the Week</span>
              <a href="/api/card?type=sector" download="wissen-sector-of-the-week.svg" className="btn btn-sm">
                Download SVG ↓
              </a>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/api/card?type=sector"
              alt="Wissen Sector of the Week Share Card"
              style={{ width: "100%", borderRadius: 12 }}
            />
          </div>
        </div>

        {forecasts.length > 0 && (
          <div style={{ display: "grid", gap: 10 }}>
            <div className="stat-label">Stamped Call Cards &amp; Solana Blinks</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {forecasts.map((f) => (
                <a
                  key={f.id}
                  href={`/api/card?type=call&id=${encodeURIComponent(f.id)}`}
                  download={`wissen-${f.id}.svg`}
                  className="btn btn-sm"
                >
                  Download {f.id} card ↓
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* One-Click X Thread Export (Rule 4: human-copied, never auto-posted) */}
      <section className="card" style={{ display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
          <div>
            <span className="pill pill-navy">Human-Approved Export</span>
            <h2 style={{ margin: "8px 0 4px", fontSize: "1.45rem" }}>One-Click X Thread</h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
              Built strictly from verified computed figures. Copy and publish manually. Wissen never auto-posts.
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
          </div>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          {tweets.map((t) => (
            <div key={t.index} className="code-box" style={{ display: "grid", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
                </div>
              </div>
              <div style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: "0.9rem" }}>{t.text}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Weekly Email Digest */}
      <section className="card" style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div>
            <span className="pill">Weekly Email Digest</span>
            <h2 style={{ margin: "8px 0 0", fontSize: "1.4rem" }}>Markdown Newsletter Export</h2>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => copy("digest", emailDigest)}
          >
            {copiedKey === "digest" ? "✓ Copied Markdown Digest" : "Copy Markdown Digest"}
          </button>
        </div>

        <pre className="code-box" style={{ margin: 0, whiteSpace: "pre-wrap", maxHeight: 360, overflowY: "auto" }}>
          {emailDigest}
        </pre>
      </section>
    </div>
  );
}
