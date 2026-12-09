"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CoinGeckoLogo, SolanaLogo } from "./BrandLogos";

export type CarouselSlide = {
  href: string;
  tag: string;
  title: string;
  desc: string;
  cta: string;
  featured?: boolean;
  badge?: string;
};

export function HeroCarousel({
  leaderLabel,
  totalCalls,
}: {
  leaderLabel: string;
  totalCalls: number;
}) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const slides: CarouselSlide[] = [
    {
      href: "/issue",
      tag: "Weekly Issue",
      title: "Solana Sector Rotation",
      desc: "See which Solana sectors are gaining market share this week, plus the Top 3 coins in the winning sector.",
      cta: "Open Weekly Issue →",
      featured: true,
      badge: leaderLabel,
    },
    {
      href: "/thesis",
      tag: "Investment Thesis",
      title: "5-Pillar Coin & Stock Check",
      desc: "Analyze any Solana coin or tokenized stock across cash inflows, liquidity vs volume, P/S revenue, and unlock risks.",
      cta: "Open Thesis Builder →",
      badge: "Stock & Flow",
    },
    {
      href: "/scorecard",
      tag: "Scorecard",
      title: "Expectation vs Reality",
      desc: "Every call is locked on Solana Mainnet and graded Hit, Miss, or Open against live CoinGecko prices.",
      cta: `See ${totalCalls} Graded Calls →`,
      badge: "Solana Mainnet",
    },
    {
      href: "/spotlights",
      tag: "Daily Picks",
      title: "Altcoin Spotlights",
      desc: "Two active Solana coins picked daily from leading sectors, checked for liquidity, holders, and safety.",
      cta: "View Today's Picks →",
      badge: "2 Per Day",
    },
    {
      href: "/gainers",
      tag: "Top Movers",
      title: "Top 10 Gainers & Losers",
      desc: "Weekly Solana movers screened by real DEX liquidity and pool age so illiquid junk never shows up.",
      cta: "See Top 10 Movers →",
      badge: "$250k+ Liq Filter",
    },
    {
      href: "/verify",
      tag: "Verify & Share",
      title: "Check Proof & Share",
      desc: "Verify any call against Solana Mainnet and live CoinGecko news, then share to X, WhatsApp, or Instagram.",
      cta: "Verify a Call →",
      badge: "X · WA · IG PNG",
    },
  ];

  function scrollToSlide(index: number) {
    const el = viewportRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>(".carousel-card");
    const target = cards[index];
    if (!target) return;
    el.scrollTo({ left: target.offsetLeft - 4, behavior: "smooth" });
    setActiveIndex(index);
  }

  // Gentle auto-scroll left to right every 4.2s (pauses on hover/touch and respects reduced motion)
  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % slides.length;
        const el = viewportRef.current;
        if (el) {
          const cards = el.querySelectorAll<HTMLElement>(".carousel-card");
          const target = cards[next];
          if (target) el.scrollTo({ left: target.offsetLeft - 4, behavior: "smooth" });
        }
        return next;
      });
    }, 4200);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  return (
    <div
      className="carousel-shell"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div className="stat-label" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <SolanaLogo size={13} />
          <span>Explore Wissen · Click any card to jump in</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ minHeight: 34, padding: "4px 10px" }}
            aria-label="Previous feature"
            onClick={() => scrollToSlide((activeIndex - 1 + slides.length) % slides.length)}
          >
            ←
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ minHeight: 34, padding: "4px 10px" }}
            aria-label="Next feature"
            onClick={() => scrollToSlide((activeIndex + 1) % slides.length)}
          >
            →
          </button>
        </div>
      </div>

      <div ref={viewportRef} className="carousel-viewport" aria-label="Wissen feature carousel">
        <div className="carousel-track">
          {slides.map((s) => (
            <Link key={s.href} href={s.href} className={`carousel-card${s.featured ? " featured" : ""}`}>
              <div style={{ display: "grid", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span
                    className={`pill ${s.featured ? "pill-blue" : "pill-navy"}`}
                    style={{ fontSize: "0.7rem", padding: "2px 9px" }}
                  >
                    {s.tag}
                  </span>
                  {s.badge && (
                    <span
                      className="tabular"
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        color: s.featured ? "#9eb8ee" : "var(--blue)",
                      }}
                    >
                      {s.badge}
                    </span>
                  )}
                </div>

                <h3 style={{ margin: 0, fontSize: "1.18rem", letterSpacing: "-0.02em" }}>{s.title}</h3>
                <p style={{ margin: 0, fontSize: "0.86rem", lineHeight: 1.5, color: s.featured ? "#c5d3f0" : "var(--muted)" }}>
                  {s.desc}
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: 10,
                  borderTop: s.featured ? "1px solid rgba(255,255,255,0.16)" : "1px solid rgba(11,31,75,0.14)",
                  fontSize: "0.84rem",
                  fontWeight: 800,
                  color: s.featured ? "#ffffff" : "var(--blue)",
                }}
              >
                <span>{s.cta}</span>
                {s.href === "/verify" ? <SolanaLogo size={13} /> : <CoinGeckoLogo size={14} />}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Dot indicators */}
      <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
        {slides.map((s, idx) => (
          <button
            key={s.href}
            type="button"
            aria-label={`Show ${s.tag}`}
            onClick={() => scrollToSlide(idx)}
            style={{
              width: activeIndex === idx ? 26 : 10,
              height: 10,
              borderRadius: 999,
              border: "1.5px solid var(--navy)",
              background: activeIndex === idx ? "var(--blue)" : "#ffffff",
              cursor: "pointer",
              padding: 0,
              transition: "width 160ms ease, background 160ms ease",
            }}
          />
        ))}
      </div>
    </div>
  );
}
