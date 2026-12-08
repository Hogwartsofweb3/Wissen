import { ping } from "../src/lib/coingecko/endpoints";

async function main() {
  const r = await ping();
  console.log(r.data.gecko_says, "|", r.source.endpoint, "|", r.source.fetchedAt);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
