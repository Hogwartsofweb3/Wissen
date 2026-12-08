"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/scorecard", label: "Scorecard" },
  { href: "/gainers", label: "Gainers & Losers" },
  { href: "/approval", label: "Approval" },
  { href: "/verify", label: "Verify Stamp" },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="site-header">
      <div className="wrap nav">
        <Link href="/" className="brand-link">
          <span className="brand-mark">W</span>
          <span>Wissen</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={`nav-link${active ? " active" : ""}`}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <span className="pill pill-blue">Solana · Graded Research</span>
      </div>
    </header>
  );
}
