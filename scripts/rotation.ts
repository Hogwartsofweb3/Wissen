import { promises as fs } from "node:fs";
import path from "node:path";
import { buildRotation } from "../src/lib/rotation/build";

/**
 * Builds the weekly rotation report from live CoinGecko data and prints it.
 *   npm run rotation
 * The JSON result is written to .cache/reports/ (gitignored, short-lived).
 */

const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString()}`;
const pp = (n: number | null) => (n === null ? "  n/a " : `${n >= 0 ? "+" : ""}${n.toFixed(2)}pp`.padStart(8));
const pc = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`.padStart(8);

async function main() {
  const res = await buildRotation({ log: (m) => console.log(m) });
  const { report } = res;

  console.log("\nUniverse stages:", JSON.stringify(res.universe.stages));
  console.log("Excluded:", JSON.stringify(res.universe.excluded));
  console.log(`Dropped for missing history: ${res.droppedNoHistory.length}`);
  console.log(`Baseline: ${res.baselineFrom} to ${res.baselineTo}`);
  console.log(`Tracked market cap: ${usd(report.trackedMcapNowUsd)} now, ${usd(report.trackedMcap7dUsd)} 7 days ago (${report.tokenCount} tokens)\n`);

  console.log("Sector      Tokens  MCap       Share  Was    Delta     Ex-largest  EW idx    Median   Up   Largest");
  for (const s of report.sectors) {
    console.log(
      [
        s.sector.padEnd(11),
        String(s.tokenCount).padStart(5),
        usd(s.mcapNowUsd).padStart(9),
        `${s.shareNowPct.toFixed(1)}%`.padStart(7),
        `${s.shareThenPct.toFixed(1)}%`.padStart(6),
        pp(s.deltaPp),
        pp(s.deltaExLargestPp).padStart(11),
        pc(s.indexEqualWeightPct),
        pc(s.indexMedianPct),
        `${Math.round(s.breadthUpPct)}%`.padStart(5),
        s.largest ? `  ${s.largest.symbol.toUpperCase()} (${s.largest.shareOfSectorPct.toFixed(0)}% of sector)` : "",
        s.thin ? " [thin sector: not ranked]" : "",
      ].join(" "),
    );
  }
  console.log(`\nLeader: ${report.leader ?? "none"}`);

  const dir = path.resolve(process.cwd(), ".cache", "reports");
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, "rotation-latest.json");
  await fs.writeFile(file, JSON.stringify(res, null, 2), "utf8");
  console.log(`\nSaved ${path.relative(process.cwd(), file)}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
