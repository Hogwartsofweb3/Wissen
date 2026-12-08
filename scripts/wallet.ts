import { Connection, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { resolveCluster, resolveRpcUrl } from "../src/lib/solana/config";
import { generateKeypairFile, loadSignerKeypair } from "../src/lib/solana/wallet";

/**
 * Dedicated devnet wallet setup & balance helper (SPEC Section 8).
 *   npm run wallet:init      -> creates local gitignored devnet-keypair.json
 *   npm run wallet:status    -> prints public key, cluster and SOL balance
 *   npm run wallet:airdrop   -> requests 1 SOL on devnet (never works on mainnet)
 */
async function main() {
  const cmd = process.argv[2] || "status";
  const cluster = resolveCluster();
  const rpcUrl = resolveRpcUrl(cluster);

  if (cmd === "init") {
    const target = process.env.SOLANA_KEYPAIR_PATH || "devnet-keypair.json";
    const created = await generateKeypairFile(target);
    console.log(`Created dedicated ${cluster} wallet:`);
    console.log(`  Public key : ${created.publicKey}`);
    console.log(`  Saved to   : ${created.path} (gitignored)`);
    console.log(`Add SOLANA_KEYPAIR_PATH=${target} to .env if not already set.`);
    return;
  }

  const kp = await loadSignerKeypair();
  const conn = new Connection(rpcUrl, "confirmed");

  if (cmd === "airdrop") {
    if (cluster !== "devnet") {
      throw new Error("Refusing airdrop: SOLANA_CLUSTER is not devnet.");
    }
    const sol = Number(process.argv[3] || "1");
    console.log(`Requesting ${sol} SOL devnet airdrop for ${kp.publicKey.toBase58()}...`);
    try {
      const sig = await conn.requestAirdrop(kp.publicKey, Math.round(sol * LAMPORTS_PER_SOL));
      const latest = await conn.getLatestBlockhash("confirmed");
      await conn.confirmTransaction({ signature: sig, ...latest }, "confirmed");
      console.log(`Airdrop confirmed: ${sig}`);
    } catch (err) {
      console.error(`Devnet RPC airdrop failed (${err instanceof Error ? err.message : String(err)}).`);
      console.error(`Fund this dedicated devnet address via https://faucet.solana.com :`);
      console.error(`  ${kp.publicKey.toBase58()}`);
      process.exitCode = 1;
      return;
    }
  }

  const lamports = Number(await conn.getBalance(kp.publicKey, "confirmed"));
  console.log(`Cluster    : ${cluster} (${rpcUrl})`);
  console.log(`Public key : ${kp.publicKey.toBase58()}`);
  console.log(`Balance    : ${(lamports / LAMPORTS_PER_SOL).toFixed(6)} SOL`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
