import { purgeAll } from "../src/lib/coingecko/cache";

/**
 * Deletes ALL cached CoinGecko data in one command (SPEC section 6).
 * Run after the hackathon winners are announced, and any time you like:
 *   npm run purge
 */
async function main() {
  await purgeAll();
  console.log("Purged all cached CoinGecko data (.cache/coingecko).");
  console.log("Also delete any scratch copies of raw API responses outside the repo.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
