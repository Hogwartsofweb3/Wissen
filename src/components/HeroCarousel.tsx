"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CoinGeckoLogo, SolanaLogo } from "./BrandLogos";

type HeroSlide = {
  href: string;
  eyebrow: string;
  title: string;
  accent: string;
  description: string;
  cta: string;
  theme: "dark" | "light" | "tint";
  stats: { label: string; value: string }[];
  badge: string;
};

export function HeroCarousel({
  thesisTitle,
  thesisMetrics,
  leaderLabel,
  totalCalls,
  stampedCalls,
}: {
  thesisTitle: string;
  thesisMetrics: { label: string; value: string }[];
  leaderLabel: string;
  totalCalls: number;
  stampedCalls: number;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const slides: HeroSlide[] = [
    {
      href: "/thesis",
      eyebrow: "This Week's Investment Thesis",
      title: thesisTitle,
      accent: "Full 5-Pillar Report.",
      description:
        "Every week, Wissen runs the math across Solana and publishes one deep, plain-English investment thesis backed by real revenue, liquidity, and tokenomics checks.",
      cta: "Read This Week's Thesis →",
      theme: "dark",
      badge: "Solana Mainnet Verified",
      stats: thesisMetrics,
    },
    {
      href: "/issue",
      eyebrow: "Weekly Research Issue",
      title: "See where money is moving on",
      accent: "Solana right now.",
      description:
        "Track 7-day market-share shifts across RWA, DePIN, AI, DeFi, Payments, and Memecoins, plus our Top 3 side-by-side comparison inside the winning sector.",
      cta: "Open Weekly Issue →",
      theme: "tint",
      badge: leaderLabel,
      stats: [
        { label: "Leading Sector", value: leaderLabel },
        { label: "Sectors Tracked", value: "6 Solana Sectors" },
        { label: "Liquidity Floor", value: "$250k+ DEX Liq" },
        { label: "Data Source", value: "Live CoinGecko" },
      ],
    },
    {
      href: "/scorecard",
      eyebrow: "Expectation vs Reality",
      title: "Solana research that",
      accent: "gets graded.",
      description:
        "Every Wissen call is locked on Solana Mainnet before it plays out, then automatically graded Hit, Miss, or Open against live CoinGecko prices.",
      cta: `Explore Scorecard (${totalCalls}) →`,
      theme: "light",
      badge: `${stampedCalls}/${totalCalls} On Mainnet`,
      stats: [
        { label: "Logged Calls", value: String(totalCalls) },
        { label: "Mainnet Stamps", value: String(stampedCalls) },
        { label: "Rule #1", value: "Never Edited" },
        { label: "Live Scoring", value: "Fresh CoinGecko" },
      ],
    },
    {
      href: "/spotlights",
      eyebrow: "Daily Research Picks",
      title: "Two safety-checked Solana coins",
      accent: "every single day.",
      description:
        "Picked straight from this week's strongest sectors and screened for real Solana DEX liquidity, pool age, top-10 holder share, and token authority flags.",
      cta: "Read Today's Spotlights →",
      theme: "dark",
      badge: "2 Daily Picks",
      stats: [
        { label: "Cadence", value: "2 Coins / Day" },
        { label: "Pool Age Gate", value: "14+ Days Old" },
        { label: "Holder Check", value: "Top-10 Audited" },
        { label: "Authority Check", value: "Mint & Freeze" },
      ],
    },
    {
      href: "/gainers",
      eyebrow: "Filtered Top Movers",
      title: "Top 10 weekly gainers & losers",
      accent: "with zero junk.",
      description:
        "See which liquid Solana coins actually led or lagged the week without micro-cap wash trading or brand-new rug pools cluttering the list.",
      cta: "See Top 10 Movers →",
      theme: "tint",
      badge: "Liquidity Filtered",
      stats: [
        { label: "Leaderboard", value: "Top 10 Up & Down" },
        { label: "Min Volume", value: "$25k+ Daily" },
        { label: "Min Market Cap", value: "$1M+ Floor" },
        { label: "Window", value: "7-Day Move" },
      ],
    },
    {
      href: "/verify",
      eyebrow: "Verify & Share",
      title: "Check the Solana proof, then",
      accent: "share in 1 click.",
      description:
        "Cross-check any Wissen call against live CoinGecko news and its permanent Solana Mainnet Memo stamp, then share to X, WhatsApp, or download an Instagram PNG card.",
      cta: "Verify & Share Now →",
      theme: "light",
      badge: "X · WhatsApp · IG",
      stats: [
        { label: "Chain Proof", value: "Solana Mainnet" },
        { label: "Live Cross-Check", value: "CoinGecko News" },
        { label: "Card Export", value: "PNG & SVG" },
        { label: "Social Share", value: "X, WA & IG" },
      ],
    },
  ];

  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5200);
    return () => clearInterval(id);
  }, [paused, slides.length]);

  const go = (next: number) => setIndex((next + slides.length) % slides.length);

  return (
    <div
      className="hero-carousel-wrap"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      aria-roledescription="carousel"
      aria-label="Wissen featured research sections"
    >
      <div className="hero-slide-frame">
        <div className="hero-slide-track" style={{ transform: `translateX(-${index * 100}%)` }}>
          {slides.map((s) => {
            const dark = s.theme === "dark";
            return (
              <Link
                key={s.href}
                href={s.href}
                className={`hero-slide hero-slide-${s.theme}`}
              >
                {/* Left story column */}
                <div style={{ display: "grid", gap: 14, alignContent: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className={`pill ${dark ? "pill-blue" : "pill-navy"}`} style={{ fontSize: "0.75rem" }}>
                      {s.eyebrow}
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        color: dark ? "#9eb8ee" : "var(--blue)",
                      }}
                    >
                      <SolanaLogo size={12} />
                      <span>{s.badge}</span>
                    </span>
                  </div>

                  <h1
                    style={{
                      margin: 0,
                      fontSize: "clamp(1.85rem, 4.6vw, 3.35rem)",
                      lineHeight: 1.04,
                      letterSpacing: "-0.04em",
                      fontWeight: 800,
                      color: dark ? "#ffffff" : "var(--navy)",
                    }}
                  >
                    {s.title}{" "}
                    <span style={{ color: dark ? "#60a5fa" : "var(--blue)" }}>{s.accent}</span>
                  </h1>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "clamp(0.95rem, 2vw, 1.08rem)",
                      lineHeight: 1.58,
                      color: dark ? "#c5d3f0" : "var(--muted)",
                      maxWidth: "54ch",
                    }}
                  >
                    {s.description}
                  </p>

                  <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
                    <span className={`btn ${dark ? "btn-primary" : "btn-navy"}`}>{s.cta}</span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        color: dark ? "#9eb8ee" : "var(--muted)",
                      }}
                    >
                      <CoinGeckoLogo size={14} />
                      <span>Click anywhere on card to open</span>
                    </span>
                  </div>
                </div>

                {/* Right live snapshot panel */}
                <div className="hero-slide-stats">
                  {s.stats.map((st) => (
                    <div
                      key={st.label}
                      style={{
                        padding: "14px 14px",
                        borderRadius: 14,
                        border: dark ? "1.5px solid rgba(255,255,255,0.22)" : "1.5px solid var(--navy)",
                        background: dark ? "rgba(255,255,255,0.07)" : "#ffffff",
                        boxShadow: dark ? "none" : "3px 3px 0 var(--navy)",
                      }}
                    >
                      <div
                        className="stat-label"
                        style={{ color: dark ? "#9eb8ee" : "var(--muted)", fontSize: "0.68rem" }}
                      >
                        {st.label}
                      </div>
                      <div
                        className="tabular"
                        style={{
                          marginTop: 5,
                          fontSize: "clamp(0.98rem, 2.2vw, 1.2rem)",
                          fontWeight: 800,
                          color: dark ? "#ffffff" : "var(--navy)",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {st.value}
                      </div>
                    </div>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Minimal Carousel Controls: clean dots + Prev/Next (no cluttered numbered labels) */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {slides.map((s, i) => (
            <button
              key={s.href}
              type="button"
              onClick={() => go(i)}
              aria-label={`Slide ${i + 1}: ${s.eyebrow}`}
              style={{
                width: i === index ? 28 : 10,
                height: 10,
                borderRadius: 999,
                border: "1.5px solid var(--navy)",
                background: i === index ? "var(--blue)" : "#ffffff",
                cursor: "pointer",
                padding: 0,
                transition: "width 180ms ease, background 180ms ease",
              }}
            />
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ minHeight: 34, padding: "4px 12px" }}
            onClick={() => go(index - 1)}
            aria-label="Previous slide"
          >
            ← Prev
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ minHeight: 34, padding: "4px 12px" }}
            onClick={() => go(index + 1)}
            aria-label="Next slide"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
