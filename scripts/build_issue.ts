import { buildProtocolComparison } from "../src/lib/modules/comparison";
import { buildNewsStories } from "../src/lib/modules/newsStories";
import { buildDailySpotlights } from "../src/lib/modules/spotlights";
import { readShortReport, writeShortReport } from "../src/lib/reports/cache";
import { buildRotation, type RotationResult } from "../src/lib/rotation/build";
import { buildUniverse } from "../src/lib/universe/build";

/**
 * One-command weekly issue & daily content bundle builder (SPEC Steps 9 & 10):
 *   npm run issue:build
 *
 * Uses short-lived cache (< 24h) under `.cache/reports/` (gitignored).
 * Builds:
 *   1. Rotation report (reuses fresh <23h cache unless --fresh is passed)
 *   2. Top-3 Protocol Comparison in the winning sector
 *   3. Today's 2 Daily Altcoin Spotlights with liquidity, holder & authority checks
 *   4. Evidence-backed Solana News Stories (/news + /insights + price/liquidity)
 */
async function main() {
  const forceFresh = process.argv.includes("--fresh");
  const log = (m: string) => console.log(m);

  let rotation = forceFresh ? null : await readShortReport<RotationResult>("rotation-latest");
  if (!rotation) {
    log("Building fresh Rotation report...");
    rotation = await buildRotation({ log });
    await writeShortReport("rotation-latest", rotation);
  } else {
    log(`Reusing fresh Rotation report from ${rotation.generatedAt} (leader: ${rotation.report.leader})`);
  }

  // Pull verified universe tokens (served quickly from short-lived CoinGecko response cache)
  const universe = await buildUniverse({ log });

  const comparison = await buildProtocolComparison({
    rotation,
    universeTokens: universe.tokens,
    limit: 3,
    log,
  });
  await writeShortReport("comparison-latest", comparison);
  log(
    `Protocol comparison (${comparison.winningSector}): ${comparison.protocols.map((p) => p.symbol.toUpperCase()).join(", ")}`,
  );

  const spotlights = await buildDailySpotlights({
    rotation,
    universeTokens: universe.tokens,
    log,
  });
  await writeShortReport("spotlights-latest", spotlights);
  log(
    `Daily spotlights (${spotlights.date}): ${spotlights.spotlights.map((s) => `${s.symbol.toUpperCase()} (${s.sector})`).join(", ")}`,
  );

  const newsStories = await buildNewsStories({
    universeTokens: universe.tokens,
    limit: 6,
    log,
  });
  await writeShortReport("news-latest", newsStories);
  log(`News stories built: ${newsStories.stories.length} stories`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
