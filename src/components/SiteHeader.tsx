"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/issue", label: "Weekly Issue" },
  { href: "/scorecard", label: "Scorecard" },
  { href: "/spotlights", label: "Spotlights" },
  { href: "/gainers", label: "Gainers" },
  { href: "/news", label: "News" },
  { href: "/share", label: "Share" },
  { href: "/approval", label: "Approval" },
  { href: "/verify", label: "Verify" },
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
      </div>
    </header>
  );
}
