"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SolanaLogo } from "./BrandLogos";

/**
 * Clean public reader navigation only.
 * Editorial Approval lives at /admin/approval (hidden from public readers).
 * Live news verification lives inside /verify (Verify & Share).
 */
const PRIMARY_NAV = [
  { href: "/", label: "Home" },
  { href: "/issue", label: "Weekly Issue" },
  { href: "/thesis", label: "Thesis" },
  { href: "/scorecard", label: "Scorecard" },
  { href: "/spotlights", label: "Spotlights" },
  { href: "/gainers", label: "Top Movers" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="site-header">
      <div className="wrap nav">
        <Link href="/" className="brand-link">
          <span className="brand-mark">W</span>
          <span>Wissen</span>
        </Link>

        {/* Desktop 5 clean reader links */}
        <nav className="nav-desktop" aria-label="Main navigation">
          {PRIMARY_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`nav-link${isActive(item.href) ? " active" : ""}`}>
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop right primary CTA */}
        <div className="nav-desktop-cta">
          <Link href="/verify" className={`btn btn-sm${isActive("/verify") ? " btn-navy" : " btn-primary"}`}>
            <SolanaLogo size={14} />
            <span>Verify &amp; Share</span>
          </Link>
        </div>

        {/* Mobile single-row right actions */}
        <div className="nav-mobile-actions">
          <Link href="/verify" className="btn btn-sm btn-primary" style={{ minHeight: 38, padding: "5px 11px" }}>
            <SolanaLogo size={13} />
            <span>Verify</span>
          </Link>
          <button
            type="button"
            className={`btn btn-sm${drawerOpen ? " btn-navy" : ""}`}
            style={{ minHeight: 38, minWidth: 42, padding: "5px 11px" }}
            onClick={() => setDrawerOpen((v) => !v)}
            aria-expanded={drawerOpen}
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
          >
            {drawerOpen ? "✕" : "☰ Menu"}
          </button>
        </div>
      </div>

      {/* Mobile full-width navigation drawer */}
      {drawerOpen && (
        <div className="mobile-drawer" role="dialog" aria-label="Navigation menu">
          <div className="mobile-drawer-grid">
            {[...PRIMARY_NAV, { href: "/verify", label: "Verify & Share" }].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`mobile-drawer-link${isActive(item.href) ? " active" : ""}`}
              >
                <span>{item.label}</span>
                <span>→</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
