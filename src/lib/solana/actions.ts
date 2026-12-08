import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import type { SolanaCluster } from "../forecasts/schema";
import { MEMO_PROGRAM_ID, resolveCluster, resolveRpcUrl } from "./config";

/**
 * Solana Actions / Blinks helpers (SPEC Section 10).
 *
 * Research-only guarantee: Blinks never include token swaps, purchases, or SOL
 * transfers — only an optional zero-value SPL Memo transaction so a reader can
 * bookmark/follow a stamped forecast on-chain.
 */

export const BLOCKCHAIN_IDS: Record<SolanaCluster, string> = {
  devnet: "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1",
  "mainnet-beta": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
};

export function actionHeaders(cluster?: SolanaCluster): Record<string, string> {
  const c = resolveCluster(cluster);
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding",
    "X-Action-Version": "2.2",
    "X-Blockchain-Ids": BLOCKCHAIN_IDS[c],
    "Content-Type": "application/json; charset=utf-8",
  };
}

export function formatFollowMemo(forecastId: string, hash: string): string {
  return `wissen:follow:v1|${forecastId}|${hash.slice(0, 16)}`;
}

export function parseFollowMemo(text: string): { forecastId: string; hashPrefix: string } | null {
  const m = /^wissen:follow:v1\|([^|]+)\|([a-f0-9]{16})$/.exec(text.trim());
  if (!m) return null;
  return { forecastId: m[1], hashPrefix: m[2] };
}

/**
 * Builds an unsigned, base64-serialized Solana Memo transaction for the
 * reader's wallet (`account`) to follow a Wissen forecast on-chain.
 * Zero SOL transfer, zero payment, zero trade instructions.
 */
export async function buildFollowMemoTransaction(opts: {
  account: string;
  forecastId: string;
  hash: string;
  cluster?: SolanaCluster;
  rpcUrl?: string;
}): Promise<{ transactionBase64: string; memoText: string; cluster: SolanaCluster }> {
  const cluster = resolveCluster(opts.cluster);
  const rpcUrl = opts.rpcUrl || resolveRpcUrl(cluster);
  const payer = new PublicKey(opts.account);
  const memoText = formatFollowMemo(opts.forecastId, opts.hash);

  const connection = new Connection(rpcUrl, "confirmed");
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");

  const tx = new Transaction({
    feePayer: payer,
    blockhash,
    lastValidBlockHeight,
  }).add(
    new TransactionInstruction({
      programId: new PublicKey(MEMO_PROGRAM_ID),
      keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
      data: Buffer.from(memoText, "utf8"),
    }),
  );

  const serialized = await tx.serialize({
    requireAllSignatures: false,
    verifySignatures: false,
  });

  return {
    transactionBase64: Buffer.from(serialized).toString("base64"),
    memoText,
    cluster,
  };
}
