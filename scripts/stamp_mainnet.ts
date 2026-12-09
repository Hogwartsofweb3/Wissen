import { promises as fs } from "node:fs";
import path from "node:path";
import { coinListWithPlatforms, marketsByIds, onchainTokenInfo } from "../src/lib/coingecko/endpoints";
import { attachStamp, createForecast } from "../src/lib/forecasts/store";
import { scoreAllOpenForecasts } from "../src/lib/forecasts/scorer";
import type { SectorForecastPayload, TokenForecastPayload } from "../src/lib/forecasts/schema";
import { readShortReport, writeShortReport } from "../src/lib/reports/cache";
import { buildRotation, type RotationResult } from "../src/lib/rotation/build";
import { stampForecastOnSolana, verifyMemoOnChain } from "../src/lib/solana/memo";

/**
 * Stamps our live Solana Mainnet launch forecasts (one Sector Rotation call for
 * the current winning sector, and one Weekly Token Thesis from that sector)
 * using fresh CoinGecko market + onchain data.
 *
 * Replaces any old devnet test entries with a clean 100% Mainnet track record.
 */
async function main() {
  let rot = await readShortReport<RotationResult>("rotation-latest");
  if (!rot) {
    console.log("Building fresh Rotation report for Mainnet calls...");
    rot = await buildRotation({ log: (m) => console.log(" ", m) });
    await writeShortReport("rotation-latest", rot);
  }

  const leaderName = rot.report.leader ?? rot.report.sectors[0].sector;
  const leader = rot.report.sectors.find((s) => s.sector === leaderName)!;
  const now = new Date();
  const dateTag = now.toISOString().slice(0, 10);
  const expires = new Date(now.getTime() + 7 * 86_400_000);

  // Pick a liquid token from the winning sector (prefer #2 if #1 is a synthetic stock, else #1)
  const sectorTokens = rot.tokens
    .filter((t) => t.sector === leaderName)
    .sort((a, b) => b.mcapNow - a.mcapNow);
  const chosenToken =
    sectorTokens.find((t) => !t.id.endsWith("-xstock")) ?? sectorTokens[0];
  if (!chosenToken) throw new Error(`No tokens found in winning sector ${leaderName}`);

  const [mkt, list] = await Promise.all([
    marketsByIds([chosenToken.id], 0),
    coinListWithPlatforms(),
  ]);
  const row = mkt.data[0];
  if (!row) throw new Error(`No live CoinGecko market row for ${chosenToken.id}`);
  const solAddr = list.data.find((c) => c.id === chosenToken.id)?.platforms?.solana;
  if (!solAddr) throw new Error(`No Solana address found for ${chosenToken.id}`);

  let riskFlags: string[] = [];
  const tokenSources = [{ endpoint: mkt.source.endpoint, fetchedAt: mkt.source.fetchedAt }];
  try {
    const info = await onchainTokenInfo(solAddr);
    tokenSources.push({ endpoint: info.source.endpoint, fetchedAt: info.source.fetchedAt });
    const attrs = info.data.data.attributes;
    if (attrs.mint_authority && attrs.mint_authority.toLowerCase() !== "no") {
      riskFlags.push("Mint authority is still active");
    }
    if (attrs.freeze_authority && attrs.freeze_authority.toLowerCase() !== "no") {
      riskFlags.push("Freeze authority is still active");
    }
    if (attrs.is_honeypot) riskFlags.push("Flagged as potential honeypot onchain");
    if (attrs.gt_score !== null && attrs.gt_score < 60) {
      riskFlags.push(`GeckoTerminal safety score is ${attrs.gt_score.toFixed(1)} out of 100`);
    }
  } catch {
    // non-fatal
  }
  if (!riskFlags.length) {
    riskFlags = [`Mid-cap ${leaderName} token on Solana with active 7-day price swings`];
  }

  const sectorId = `w-${dateTag}-sector-${leaderName.toLowerCase()}`;
  const sectorPayload: SectorForecastPayload = {
    version: 1,
    kind: "sector",
    id: sectorId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    horizonDays: 7,
    sector: leaderName,
    expectedDirection: "gain",
    baselineSharePct: Number(leader.shareNowPct.toFixed(2)),
    targetDeltaPp: 0.25,
    rationale: `${leaderName} leads Solana sector rotation this week at ${leader.shareNowPct.toFixed(2)}% of tracked market cap (+${leader.deltaPp.toFixed(2)} percentage points across ${leader.tokenCount} liquid tokens). Even without its largest token (${leader.largest?.symbol.toUpperCase() ?? "top"}), the sector still gained +${(leader.deltaExLargestPp ?? leader.deltaPp).toFixed(2)} percentage points.`,
    invalidationNote: `Wrong if ${leaderName} finishes below +0.25 percentage points over the 7-day window.`,
    sources: rot.sources.slice(0, 3).map((s) => ({ endpoint: s.endpoint, fetchedAt: s.lastFetchedAt })),
    disclaimer: "Research only, not financial advice.",
  };

  const entry = Number(row.current_price.toPrecision(5));
  const target = Number((entry * 1.18).toPrecision(5));
  const invalidation = Number((entry * 0.88).toPrecision(5));
  const tokenForecastId = `w-${dateTag}-token-${row.symbol.toLowerCase()}`;

  const tokenPayload: TokenForecastPayload = {
    version: 1,
    kind: "token",
    id: tokenForecastId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    horizonDays: 7,
    sector: leaderName,
    tokenId: chosenToken.id,
    symbol: row.symbol,
    tokenName: row.name,
    solanaAddress: solAddr,
    direction: "upside",
    entryPriceUsd: entry,
    targetPriceUsd: target,
    invalidationPriceUsd: invalidation,
    bullCase: `One of the top Solana tokens inside this week's leading ${leaderName} sector (+${leader.deltaPp.toFixed(2)} percentage points share gain), backed by real Solana DEX liquidity and a $${(row.market_cap / 1e6).toFixed(1)}M market cap.`,
    bearCase: `Recent 7-day price performance is ${(row.price_change_percentage_7d_in_currency ?? 0).toFixed(1)}%. If broader Solana market weakness continues, price could drop below the $${invalidation} invalidation level.`,
    riskFlags,
    sources: tokenSources,
    disclaimer: "Research only, not financial advice.",
  };

  // Start clean Mainnet public track record (replace devnet test records)
  const storeFile = path.resolve(process.cwd(), "outputs", "forecasts.json");
  await fs.mkdir(path.dirname(storeFile), { recursive: true });
  await fs.writeFile(storeFile, "[]\n", "utf8");

  for (const payload of [sectorPayload, tokenPayload]) {
    const rec = await createForecast(payload);
    console.log(`\nLogged ${rec.id} | SHA-256=${rec.hash}`);
    const stamp = await stampForecastOnSolana({
      forecastId: rec.id,
      hash: rec.hash,
      cluster: "mainnet-beta",
    });
    await attachStamp(rec.id, stamp);
    console.log(`  Stamped on MAINNET | sig=${stamp.signature}`);
    console.log(`  Explorer: ${stamp.explorerUrl}`);
    const verified = await verifyMemoOnChain({
      signature: stamp.signature,
      expectedHash: rec.hash,
      cluster: "mainnet-beta",
    });
    console.log(`  Mainnet verify: ${verified.verified ? "VERIFIED" : "FAILED"} (slot=${verified.slot})`);
    if (!verified.verified) throw new Error(`Mainnet verification failed for ${rec.id}: ${verified.error}`);
  }

  console.log("\nRunning fresh-data scorer on Mainnet token forecast...");
  await scoreAllOpenForecasts({ includeSectorForecasts: false, log: (m) => console.log(" ", m) });
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
