import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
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
    "Clear weekly Solana sector trends, forecasts locked on Solana Mainnet, and live grading against fresh CoinGecko data. Research only, not financial advice.",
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
        <div className="wrap" style={{ width: "100%" }}>
          <footer className="footer">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <SolanaLogo size={14} />
              <span>Research only, not financial advice. Wissen never says &ldquo;buy&rdquo;.</span>
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <CoinGeckoLogo size={16} />
              <span>
                Data by{" "}
                <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
                  CoinGecko API
                </a>
                .
              </span>
            </span>
          </footer>
        </div>
        <MobileDock />
      </body>
    </html>
  );
}
