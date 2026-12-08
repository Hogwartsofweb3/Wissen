import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
  type Keypair,
  type ParsedTransactionWithMeta,
} from "@solana/web3.js";
import type { MemoStamp, SolanaCluster } from "../forecasts/schema";
import { explorerTxUrl, MEMO_PROGRAM_ID, resolveCluster, resolveRpcUrl } from "./config";
import { loadSignerKeypair } from "./wallet";

/**
 * Memo format: compact, self-describing, human-readable on Solana Explorer.
 * Example: wissen:v1|w-2026-12-08-rwa|<64-char-sha256-hex>
 */
export function formatMemoText(forecastId: string, sha256Hash: string): string {
  return `wissen:v1|${forecastId}|${sha256Hash}`;
}

export type ParsedWissenMemo = {
  version: string;
  forecastId: string;
  hash: string;
};

export function parseWissenMemo(text: string): ParsedWissenMemo | null {
  const trimmed = text.trim();
  const match = /^wissen:(v\d+)\|([^|]+)\|([a-f0-9]{64})$/.exec(trimmed);
  if (!match) return null;
  return { version: match[1], forecastId: match[2], hash: match[3] };
}

/**
 * Posts a forecast's canonical SHA-256 hash to Solana via the SPL Memo program.
 * Cluster defaults to devnet; switches cleanly to mainnet-beta via SOLANA_CLUSTER.
 */
export async function stampForecastOnSolana(opts: {
  forecastId: string;
  hash: string;
  cluster?: SolanaCluster;
  rpcUrl?: string;
  signer?: Keypair;
}): Promise<MemoStamp> {
  const cluster = resolveCluster(opts.cluster);
  const rpcUrl = opts.rpcUrl || resolveRpcUrl(cluster);
  const signer = opts.signer ?? (await loadSignerKeypair());
  const memoText = formatMemoText(opts.forecastId, opts.hash);

  const connection = new Connection(rpcUrl, "confirmed");
  const ix = new TransactionInstruction({
    programId: new PublicKey(MEMO_PROGRAM_ID),
    keys: [{ pubkey: signer.publicKey, isSigner: true, isWritable: false }],
    data: Buffer.from(memoText, "utf8"),
  });

  const tx = new Transaction().add(ix);
  const signature = await sendAndConfirmTransaction(connection, tx, [signer], {
    commitment: "confirmed",
  });

  const txInfo = await connection.getTransaction(signature, {
    commitment: "confirmed",
    maxSupportedTransactionVersion: 0,
  });

  return {
    cluster,
    programId: MEMO_PROGRAM_ID,
    signature,
    memoText,
    signer: signer.publicKey.toBase58(),
    slot: txInfo?.slot !== undefined ? Number(txInfo.slot) : undefined,
    stampedAt: txInfo?.blockTime ? new Date(Number(txInfo.blockTime) * 1000).toISOString() : new Date().toISOString(),
    explorerUrl: explorerTxUrl(signature, cluster),
  };
}

/** Extracts all Memo instruction UTF-8 strings from a parsed Solana transaction. */
export function extractMemosFromParsedTx(tx: ParsedTransactionWithMeta): string[] {
  const memos: string[] = [];
  const instructions = tx.transaction.message.instructions;
  for (const ix of instructions) {
    const progId = ix.programId.toBase58();
    if (progId !== MEMO_PROGRAM_ID && progId !== "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo") continue;
    if ("parsed" in ix && typeof ix.parsed === "string") {
      memos.push(ix.parsed);
    }
  }
  // Fallback: check log messages ("Program log: Memo (len N): \"...\"") if parsed field wasn't populated
  if (!memos.length && tx.meta?.logMessages) {
    for (const line of tx.meta.logMessages) {
      const m = /Program log: Memo \(len \d+\): "(.+)"$/.exec(line);
      if (m) memos.push(m[1]);
    }
  }
  return memos;
}

export type OnChainVerifyResult = {
  verified: boolean;
  cluster: SolanaCluster;
  signature: string;
  explorerUrl: string;
  slot: number | null;
  blockTime: string | null;
  signer: string | null;
  memos: string[];
  parsedMemo: ParsedWissenMemo | null;
  expectedHash: string | null;
  hashMatches: boolean | null;
  error?: string;
};

/**
 * Fetches a transaction directly from Solana RPC and verifies whether its Memo
 * instruction matches the expected forecast SHA-256 hash.
 */
export async function verifyMemoOnChain(opts: {
  signature: string;
  expectedHash?: string;
  cluster?: SolanaCluster;
  rpcUrl?: string;
}): Promise<OnChainVerifyResult> {
  const cluster = resolveCluster(opts.cluster);
  const rpcUrl = opts.rpcUrl || resolveRpcUrl(cluster);
  const signature = opts.signature.trim();
  const expectedHash = opts.expectedHash?.trim().toLowerCase() || null;
  const explorerUrl = explorerTxUrl(signature, cluster);

  const connection = new Connection(rpcUrl, "confirmed");
  let tx: ParsedTransactionWithMeta | null = null;
  try {
    tx = await connection.getParsedTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
  } catch (err) {
    return {
      verified: false,
      cluster,
      signature,
      explorerUrl,
      slot: null,
      blockTime: null,
      signer: null,
      memos: [],
      parsedMemo: null,
      expectedHash,
      hashMatches: expectedHash ? false : null,
      error: `RPC lookup failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!tx) {
    return {
      verified: false,
      cluster,
      signature,
      explorerUrl,
      slot: null,
      blockTime: null,
      signer: null,
      memos: [],
      parsedMemo: null,
      expectedHash,
      hashMatches: expectedHash ? false : null,
      error: `Transaction not found on ${cluster}. Check the signature and cluster.`,
    };
  }

  if (tx.meta?.err) {
    return {
      verified: false,
      cluster,
      signature,
      explorerUrl,
      slot: Number(tx.slot),
      blockTime: tx.blockTime ? new Date(Number(tx.blockTime) * 1000).toISOString() : null,
      signer: tx.transaction.message.accountKeys[0]?.pubkey.toBase58() ?? null,
      memos: [],
      parsedMemo: null,
      expectedHash,
      hashMatches: expectedHash ? false : null,
      error: "Transaction failed on-chain.",
    };
  }

  const memos = extractMemosFromParsedTx(tx);
  const parsedMemo = memos.map(parseWissenMemo).find((m) => m !== null) ?? null;
  const signer = tx.transaction.message.accountKeys.find((k) => k.signer)?.pubkey.toBase58() ?? null;
  const blockTime = tx.blockTime ? new Date(Number(tx.blockTime) * 1000).toISOString() : null;

  if (!memos.length) {
    return {
      verified: false,
      cluster,
      signature,
      explorerUrl,
      slot: Number(tx.slot),
      blockTime,
      signer,
      memos,
      parsedMemo: null,
      expectedHash,
      hashMatches: expectedHash ? false : null,
      error: "No Solana Memo instruction found in this transaction.",
    };
  }

  const hashMatches = expectedHash
    ? parsedMemo?.hash === expectedHash || memos.some((m) => m.toLowerCase().includes(expectedHash))
    : null;

  const verified = expectedHash ? Boolean(hashMatches) : parsedMemo !== null;

  return {
    verified,
    cluster,
    signature,
    explorerUrl,
    slot: Number(tx.slot),
    blockTime,
    signer,
    memos,
    parsedMemo,
    expectedHash,
    hashMatches,
    error: expectedHash && !hashMatches ? "On-chain memo hash does not match the expected SHA-256 hash." : undefined,
  };
}
