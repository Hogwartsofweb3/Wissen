import { hashForecastPayload } from "../src/lib/forecasts/hash";
import { scoreAllOpenForecasts } from "../src/lib/forecasts/scorer";
import { attachStamp, getForecast, listForecasts, summarizeScorecard } from "../src/lib/forecasts/store";
import { stampForecastOnSolana, verifyMemoOnChain } from "../src/lib/solana/memo";

/**
 * Forecast CLI (SPEC Steps 5 & 6):
 *   npm run forecast -- list
 *   npm run forecast -- stamp <forecast-id>
 *   npm run forecast -- verify <forecast-id>
 *   npm run forecast -- score [--tokens-only]
 */
async function main() {
  const cmd = process.argv[2] || "list";

  if (cmd === "list") {
    const all = await listForecasts();
    const s = summarizeScorecard(all);
    console.log(
      `Forecasts: ${s.total} total | ${s.stamped} stamped | Hit: ${s.hits} | Miss: ${s.misses} | Open: ${s.open}${
        s.hitRatePct !== null ? ` | Hit rate: ${s.hitRatePct.toFixed(1)}%` : ""
      }`,
    );
    for (const r of all) {
      const label =
        r.payload.kind === "token"
          ? `${r.payload.symbol.toUpperCase()} (${r.payload.sector})`
          : `SECTOR ${r.payload.sector}`;
      const st = r.score?.status ?? "Open";
      const stamped = r.stamp ? `${r.stamp.cluster}:${r.stamp.signature.slice(0, 10)}...` : "unstamped";
      console.log(`  ${r.id.padEnd(28)} ${label.padEnd(24)} ${st.padEnd(6)} ${stamped}  hash=${r.hash.slice(0, 12)}...`);
    }
    return;
  }

  if (cmd === "stamp") {
    const id = process.argv[3];
    if (!id) throw new Error("Usage: npm run forecast -- stamp <forecast-id>");
    const rec = await getForecast(id);
    if (!rec) throw new Error(`Forecast "${id}" not found.`);
    const { hash } = hashForecastPayload(rec.payload);
    if (hash !== rec.hash) throw new Error(`Hash mismatch for "${id}". Refusing to stamp.`);
    console.log(`Stamping forecast ${id} (hash ${hash}) on Solana...`);
    const stamp = await stampForecastOnSolana({ forecastId: id, hash });
    await attachStamp(id, stamp);
    console.log(`Stamped on ${stamp.cluster}!`);
    console.log(`  Signature : ${stamp.signature}`);
    console.log(`  Memo      : ${stamp.memoText}`);
    console.log(`  Explorer  : ${stamp.explorerUrl}`);
    return;
  }

  if (cmd === "verify") {
    const id = process.argv[3];
    if (!id) throw new Error("Usage: npm run forecast -- verify <forecast-id>");
    const rec = await getForecast(id);
    if (!rec) throw new Error(`Forecast "${id}" not found.`);
    if (!rec.stamp) throw new Error(`Forecast "${id}" has not been stamped on Solana yet.`);
    const { hash } = hashForecastPayload(rec.payload);
    const res = await verifyMemoOnChain({
      signature: rec.stamp.signature,
      expectedHash: hash,
      cluster: rec.stamp.cluster,
    });
    console.log(`Forecast     : ${id}`);
    console.log(`Local hash   : ${hash}`);
    console.log(`Record hash  : ${rec.hash} (${hash === rec.hash ? "MATCH" : "MISMATCH"})`);
    console.log(`On-chain     : ${res.verified ? "VERIFIED" : "FAILED"} (${res.cluster})`);
    console.log(`Block time   : ${res.blockTime ?? "unknown"} | slot ${res.slot ?? "unknown"}`);
    console.log(`Memo text    : ${res.memos.join(" | ") || "(none)"}`);
    console.log(`Explorer     : ${res.explorerUrl}`);
    if (res.error) console.log(`Error        : ${res.error}`);
    if (!res.verified || hash !== rec.hash) process.exit(1);
    return;
  }

  if (cmd === "score") {
    const tokensOnly = process.argv.includes("--tokens-only");
    const res = await scoreAllOpenForecasts({
      includeSectorForecasts: !tokensOnly,
      log: (m) => console.log(m),
    });
    console.log(`Done. Updated ${res.updated.length} open forecast(s); skipped ${res.skippedFinalized} finalized.`);
    return;
  }

  throw new Error(`Unknown command "${cmd}". Use: list | stamp <id> | verify <id> | score`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
