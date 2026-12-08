import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Wissen: Solana research that gets graded",
  description:
    "Weekly Solana sector rotation, forecasts stamped on Solana and scored against later data. Research, not financial advice.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={inter.variable}>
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
      </body>
    </html>
  );
}
