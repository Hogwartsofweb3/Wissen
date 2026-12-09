import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { CoinGeckoLogo, SolanaLogo } from "@/components/BrandLogos";
import { MobileDock } from "@/components/MobileDock";
import { RotationTicker } from "@/components/RotationTicker";
import { SiteHeader } from "@/components/SiteHeader";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Wissen: Solana research that gets graded",
  description:
    "Weekly Solana investment theses, sector rotation, forecasts locked on Solana Mainnet, and live grading against fresh CoinGecko data. Research only, not financial advice.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B1F4B",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const rotation = await readShortReport<RotationResult>("rotation-latest");

  return (
    <html lang="en">
      <body className={inter.variable}>
        <RotationTicker
          sectors={rotation?.report.sectors ?? []}
          generatedAt={rotation?.generatedAt ?? null}
        />
        <SiteHeader />
        <main className="wrap">{children}</main>

        <footer className="site-footer-band">
          <div className="wrap">
            <div className="site-footer-grid">
              {/* Brand & one-liner */}
              <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
                <Link
                  href="/"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 10,
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: "1.35rem",
                    letterSpacing: "-0.03em",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      background: "#ffffff",
                      color: "var(--navy)",
                      fontWeight: 800,
                    }}
                  >
                    W
                  </span>
                  <span>Wissen</span>
                </Link>
                <p style={{ margin: 0, color: "#c5d3f0", fontSize: "0.9rem", lineHeight: 1.55, maxWidth: "32ch" }}>
                  Solana research that gets graded. Weekly theses and sector trends locked on Solana Mainnet and scored
                  publicly.
                </p>
              </div>

              {/* Read */}
              <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>Read</div>
                <Link href="/thesis">This Week&apos;s Thesis</Link>
                <Link href="/issue">Weekly Rotation Issue</Link>
                <Link href="/spotlights">Daily Spotlights</Link>
                <Link href="/gainers">Top 10 Weekly Movers</Link>
              </div>

              {/* Proof & Share */}
              <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>Proof &amp; Share</div>
                <Link href="/scorecard">Public Scorecard</Link>
                <Link href="/verify">Verify &amp; Share Hub</Link>
                <Link href="/share">Weekly Digest &amp; Cards</Link>
                <a href="https://github.com/Hogwartsofweb3/Wissen" target="_blank" rel="noreferrer">
                  GitHub Repository ↗
                </a>
              </div>

              {/* Jump to sections */}
              <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
                <div className="stat-label" style={{ color: "#9eb8ee" }}>About Wissen</div>
                <Link href="/#problem">The Problem</Link>
                <Link href="/#solution">The Solution</Link>
                <Link href="/#use-cases">Use Cases</Link>
                <Link href="/#faqs">FAQs</Link>
              </div>
            </div>

            <div className="site-footer-bottom">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <SolanaLogo size={14} />
                <span>Research only, not financial advice. Wissen never says &ldquo;buy&rdquo;.</span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <CoinGeckoLogo size={16} />
                <span>
                  Data by{" "}
                  <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" style={{ color: "#ffffff" }}>
                    CoinGecko API
                  </a>{" "}
                  &amp; DefiLlama.
                </span>
              </span>
            </div>
          </div>
        </footer>
        <MobileDock />
      </body>
    </html>
  );
}
