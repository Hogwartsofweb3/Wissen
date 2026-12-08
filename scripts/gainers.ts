import { promises as fs } from "node:fs";
import path from "node:path";
import { buildGainersLosers } from "../src/lib/gainers/build";

/**
 * Computes Top 10 weekly Solana gainers & losers after liquidity/volume/age filters.
 *   npm run gainers
 * Writes a short-lived JSON report under .cache/reports/ (gitignored).
 */
const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;
const pct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`.padStart(9);

async function main() {
  const res = await buildGainersLosers({ log: (m) => console.log(m) });
  const { report } = res;

  console.log(
    `\nEligible Solana tokens: ${report.eligibleCount} (filtered out ${report.filteredOutCount}) | Thresholds: liq >= ${usd(report.thresholds.minSolanaLiquidityUsd)}, vol >= ${usd(report.thresholds.minSolanaVolume24hUsd)}, age >= ${report.thresholds.minPoolAgeDays}d\n`,
  );

  const printTable = (title: string, rows: typeof report.topGainers) => {
    console.log(title);
    console.log("  Rank  Symbol      Sector      7d Chg     MCap       Sol Liq    Age");
    rows.forEach((r, i) => {
      console.log(
        `  ${String(i + 1).padStart(2)}    ${r.symbol.toUpperCase().padEnd(11)} ${r.sector.padEnd(11)} ${pct(r.change7dPct)}  ${usd(r.marketCapUsd).padStart(8)}  ${usd(r.solanaLiquidityUsd).padStart(9)}  ${Math.round(r.poolAgeDays)}d`,
      );
    });
    console.log("");
  };

  printTable("TOP 10 WEEKLY GAINERS (FILTERED SOLANA UNIVERSE)", report.topGainers);
  printTable("TOP 10 WEEKLY LOSERS (FILTERED SOLANA UNIVERSE)", report.topLosers);

  const dir = path.resolve(process.cwd(), ".cache", "reports");
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, "gainers-latest.json");
  await fs.writeFile(file, JSON.stringify(res, null, 2), "utf8");
  console.log(`Saved ${path.relative(process.cwd(), file)}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
