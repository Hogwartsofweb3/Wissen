import type { SolanaCluster } from "../forecasts/schema";

/**
 * Official SPL Memo Program v2 — identical program ID on devnet and mainnet-beta.
 */
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

export const DEFAULT_RPC_BY_CLUSTER: Record<SolanaCluster, string> = {
  devnet: "https://api.devnet.solana.com",
  "mainnet-beta": "https://api.mainnet-beta.solana.com",
};

export function resolveCluster(cluster?: SolanaCluster): SolanaCluster {
  if (cluster) return cluster;
  const raw = process.env.SOLANA_CLUSTER?.trim();
  if (raw === "mainnet-beta") return "mainnet-beta";
  return "devnet";
}

export function resolveRpcUrl(cluster?: SolanaCluster): string {
  const c = resolveCluster(cluster);
  if (cluster && cluster !== resolveCluster()) {
    // Explicit cluster override (e.g. verifying a devnet tx when env points to mainnet, or vice versa)
    return DEFAULT_RPC_BY_CLUSTER[cluster];
  }
  return process.env.SOLANA_RPC_URL?.trim() || DEFAULT_RPC_BY_CLUSTER[c];
}

export function explorerTxUrl(signature: string, cluster: SolanaCluster): string {
  const suffix = cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}
