import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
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
    "Weekly Solana sector rotation, forecasts stamped on Solana and scored against later data. Research, not financial advice.",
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
        <div className="wrap">
          <footer className="footer">
            <span>Research only, not financial advice. Wissen never says &ldquo;buy&rdquo;.</span>
            <span>
              Data by{" "}
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
                CoinGecko API
              </a>
              .
            </span>
          </footer>
        </div>
        <MobileDock />
      </body>
    </html>
  );
}
