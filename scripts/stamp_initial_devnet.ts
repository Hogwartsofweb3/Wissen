import { promises as fs } from "node:fs";
import path from "node:path";
import { coinListWithPlatforms, marketsByIds, onchainTokenInfo } from "../src/lib/coingecko/endpoints";
import { createForecast, attachStamp } from "../src/lib/forecasts/store";
import { scoreAllOpenForecasts } from "../src/lib/forecasts/scorer";
import type { SectorForecastPayload, TokenForecastPayload } from "../src/lib/forecasts/schema";
import { stampForecastOnSolana, verifyMemoOnChain } from "../src/lib/solana/memo";
import type { RotationResult } from "../src/lib/rotation/build";

/**
 * Logs our initial live devnet forecasts from real CoinGecko market + onchain data,
 * stamps them on Solana devnet via the Memo program, verifies each on-chain,
 * and scores open token forecasts against fresh prices.
 */
async function main() {
  const rotPath = path.resolve(process.cwd(), ".cache/reports/rotation-latest.json");
  const rot = JSON.parse(await fs.readFile(rotPath, "utf8")) as RotationResult;
  const rwa = rot.report.sectors.find((s) => s.sector === "RWA");
  if (!rwa) throw new Error("RWA sector missing from latest rotation report");

  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 86_400_000);

  // 1. Sector forecast on today's Rotation Delta leader (RWA)
  const sectorId = "w-2026-12-08-sector-rwa";
  const sectorPayload: SectorForecastPayload = {
    version: 1,
    kind: "sector",
    id: sectorId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    horizonDays: 7,
    sector: "RWA",
    expectedDirection: "gain",
    baselineSharePct: Number(rwa.shareNowPct.toFixed(2)),
    targetDeltaPp: 0.25,
    rationale: `RWA leads Solana sector rotation at ${rwa.shareNowPct.toFixed(2)}% tracked share (+${rwa.deltaPp.toFixed(2)}pp week-on-week across ${rwa.tokenCount} liquid tokens), holding +${(rwa.deltaExLargestPp ?? rwa.deltaPp).toFixed(2)}pp even excluding its largest token (${rwa.largest?.symbol.toUpperCase() ?? "top"}).`,
    invalidationNote: "RWA 7-day Rotation Delta finishes below +0.25pp at the 7-day horizon.",
    sources: rot.sources.slice(0, 3).map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt })),
    disclaimer: "Research only, not financial advice.",
  };

  // 2. Weekly token thesis from the winning sector (RWA): collector-crypt (CARDS)
  const tokenId = "collector-crypt";
  const [mkt, list] = await Promise.all([marketsByIds([tokenId], 0), coinListWithPlatforms()]);
  const row = mkt.data[0];
  if (!row) throw new Error(`No live market row for ${tokenId}`);
  const solAddr = list.data.find((c) => c.id === tokenId)?.platforms?.solana;
  if (!solAddr) throw new Error(`No Solana address found for ${tokenId}`);
  const info = await onchainTokenInfo(solAddr);
  const attrs = info.data.data.attributes;

  const riskFlags: string[] = [];
  if (attrs.mint_authority && attrs.mint_authority !== "no") riskFlags.push(`Mint authority active (${attrs.mint_authority})`);
  if (attrs.freeze_authority && attrs.freeze_authority !== "no") riskFlags.push(`Freeze authority active (${attrs.freeze_authority})`);
  if (attrs.is_honeypot) riskFlags.push("Honeypot warning flagged onchain");
  if (attrs.gt_score !== null && attrs.gt_score < 60) riskFlags.push(`GeckoTerminal score ${attrs.gt_score.toFixed(1)}/100`);
  if (!riskFlags.length) riskFlags.push("High 7d volatility across Solana RWA mid-caps");

  const entry = Number(row.current_price.toPrecision(5));
  const target = Number((entry * 1.18).toPrecision(5));
  const invalidation = Number((entry * 0.88).toPrecision(5));

  const tokenForecastId = "w-2026-12-08-token-cards";
  const tokenPayload: TokenForecastPayload = {
    version: 1,
    kind: "token",
    id: tokenForecastId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    horizonDays: 7,
    sector: "RWA",
    tokenId,
    symbol: row.symbol,
    tokenName: row.name,
    solanaAddress: solAddr,
    direction: "upside",
    entryPriceUsd: entry,
    targetPriceUsd: target,
    invalidationPriceUsd: invalidation,
    bullCase: `Leading Solana-native RWA protocol token inside the week's strongest sector (+${rwa.deltaPp.toFixed(2)}pp Rotation Delta) with active Solana DEX liquidity and $${(row.market_cap / 1e6).toFixed(1)}M market cap.`,
    bearCase: `Broad Solana drawdown pushed 7-day price performance to ${(row.price_change_percentage_7d_in_currency ?? 0).toFixed(1)}%; thin risk appetite could extend downside below invalidation.`,
    riskFlags,
    sources: [
      { endpoint: mkt.source.endpoint, fetchedAt: mkt.source.fetchedAt },
      { endpoint: info.source.endpoint, fetchedAt: info.source.fetchedAt },
    ],
    disclaimer: "Research only, not financial advice.",
  };

  for (const payload of [sectorPayload, tokenPayload]) {
    const rec = await createForecast(payload);
    console.log(`\nLogged ${rec.id} | hash=${rec.hash}`);
    const stamp = await stampForecastOnSolana({ forecastId: rec.id, hash: rec.hash });
    await attachStamp(rec.id, stamp);
    console.log(`  Stamped on ${stamp.cluster} | sig=${stamp.signature}`);
    console.log(`  Explorer: ${stamp.explorerUrl}`);
    const verified = await verifyMemoOnChain({
      signature: stamp.signature,
      expectedHash: rec.hash,
      cluster: stamp.cluster,
    });
    console.log(`  On-chain verify: ${verified.verified ? "VERIFIED" : "FAILED"} (slot=${verified.slot})`);
    if (!verified.verified) throw new Error(`Live verification failed for ${rec.id}: ${verified.error}`);
  }

  console.log("\nRunning fresh-data scorer on open token forecasts...");
  await scoreAllOpenForecasts({ includeSectorForecasts: false, log: (m) => console.log(" ", m) });
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
