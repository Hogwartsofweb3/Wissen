"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const PRIMARY_NAV = [
  { href: "/", label: "Overview" },
  { href: "/issue", label: "Weekly Issue" },
  { href: "/scorecard", label: "Scorecard" },
  { href: "/spotlights", label: "Spotlights" },
  { href: "/gainers", label: "Gainers" },
  { href: "/news", label: "News" },
];

const MORE_NAV = [
  { href: "/share", label: "Share & Digest", desc: "SVG cards, X threads, weekly email" },
  { href: "/approval", label: "Approval Queue", desc: "Number-Check gate & editorial review" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Close menus whenever route changes
  useEffect(() => {
    setDrawerOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const moreActive = MORE_NAV.some((item) => isActive(item.href));

  return (
    <header className="site-header">
      <div className="wrap nav">
        <Link href="/" className="brand-link">
          <span className="brand-mark">W</span>
          <span>Wissen</span>
        </Link>

        {/* Desktop primary links + More dropdown */}
        <nav className="nav-desktop" aria-label="Main navigation">
          {PRIMARY_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`nav-link${isActive(item.href) ? " active" : ""}`}>
              {item.label}
            </Link>
          ))}

          <div className="nav-more">
            <button
              type="button"
              className={`nav-link${moreActive ? " active" : ""}`}
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
            >
              More {moreOpen ? "▴" : "▾"}
            </button>
            {moreOpen && (
              <div className="nav-dropdown" role="menu">
                {MORE_NAV.map((item) => (
                  <Link key={item.href} href={item.href} role="menuitem" onClick={() => setMoreOpen(false)}>
                    {item.label}
                    <span>{item.desc}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Desktop right primary CTA */}
        <div className="nav-desktop-cta">
          <Link href="/verify" className={`btn btn-sm${isActive("/verify") ? " btn-navy" : " btn-primary"}`}>
            ◆ Verify Stamp
          </Link>
        </div>

        {/* Mobile single-row right actions */}
        <div className="nav-mobile-actions">
          <Link href="/verify" className="btn btn-sm btn-primary" style={{ minHeight: 38, padding: "5px 11px" }}>
            ◆ Verify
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
          <div>
            <div className="stat-label" style={{ marginBottom: 8 }}>
              Research
            </div>
            <div className="mobile-drawer-grid">
              {PRIMARY_NAV.map((item) => (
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

          <div>
            <div className="stat-label" style={{ marginBottom: 8 }}>
              Tools &amp; Editorial
            </div>
            <div className="mobile-drawer-grid">
              {[...MORE_NAV, { href: "/verify", label: "Verify Stamp" }].map((item) => (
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
        </div>
      )}
    </header>
  );
}
