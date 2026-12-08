import { promises as fs } from "node:fs";
import path from "node:path";
import { Keypair } from "@solana/web3.js";

/**
 * Loads the dedicated Wissen stamping wallet (SPEC Section 8 & 10).
 * Never use a personal wallet.
 *
 * Resolution order:
 * 1. SOLANA_KEYPAIR_JSON env var (JSON byte array, useful for cloud deployments)
 * 2. SOLANA_KEYPAIR_PATH env var (path to a gitignored *-keypair.json file)
 */
export async function loadSignerKeypair(): Promise<Keypair> {
  const rawJson = process.env.SOLANA_KEYPAIR_JSON?.trim();
  if (rawJson) {
    return parseKeypairJson(rawJson, "SOLANA_KEYPAIR_JSON");
  }

  const keypairPath = process.env.SOLANA_KEYPAIR_PATH?.trim();
  if (!keypairPath) {
    throw new Error(
      "No Solana keypair configured. Set SOLANA_KEYPAIR_PATH (e.g. devnet-keypair.json) or SOLANA_KEYPAIR_JSON in .env. Run `npm run wallet:init` to create a dedicated devnet wallet.",
    );
  }
  const abs = path.resolve(/*turbopackIgnore: true*/ process.cwd(), keypairPath);
  const content = await fs.readFile(abs, "utf8");
  return parseKeypairJson(content, keypairPath);
}

export async function parseKeypairJson(text: string, label: string): Promise<Keypair> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON in Solana keypair (${label}).`);
  }
  if (!Array.isArray(parsed) || parsed.length !== 64 || !parsed.every((n) => typeof n === "number")) {
    throw new Error(`Solana keypair (${label}) must be a 64-byte JSON array.`);
  }
  return await Keypair.fromSecretKey(Uint8Array.from(parsed));
}

/** Creates a brand-new keypair file locally (must match gitignored *-keypair.json pattern). */
export async function generateKeypairFile(filePath: string): Promise<{ publicKey: string; path: string }> {
  const abs = path.resolve(/*turbopackIgnore: true*/ process.cwd(), filePath);
  try {
    await fs.access(abs);
    throw new Error(`Keypair file already exists at ${filePath}. Refusing to overwrite.`);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") throw err;
  }
  const kp = await Keypair.generate();
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, JSON.stringify(Array.from(kp.secretKey)), { encoding: "utf8", mode: 0o600 });
  return { publicKey: kp.publicKey.toBase58(), path: abs };
}
