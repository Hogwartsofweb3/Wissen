import { NextRequest, NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { parseFollowMemo } from "@/lib/solana/actions";
import { resolveCluster, resolveRpcUrl } from "@/lib/solana/config";
import { extractMemosFromParsedTx } from "@/lib/solana/memo";
import type { SolanaCluster } from "@/lib/forecasts/schema";

export const dynamic = "force-dynamic";

/**
 * Scans a Solana wallet's recent transactions for `wissen:follow:v1|<id>|<hash>`
 * research bookmark memos so a connected wallet's Personal Scorecard syncs
 * automatically from on-chain state (SPEC Section 10 stretch).
 */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.trim() || "";
  const clusterParam = req.nextUrl.searchParams.get("cluster");
  const cluster: SolanaCluster = clusterParam === "mainnet-beta" ? "mainnet-beta" : resolveCluster();

  if (!address) {
    return NextResponse.json({ error: "Missing address query parameter" }, { status: 400 });
  }

  let pubkey: PublicKey;
  try {
    pubkey = new PublicKey(address);
  } catch {
    return NextResponse.json({ error: "Invalid Solana base58 public key" }, { status: 400 });
  }

  try {
    const conn = new Connection(resolveRpcUrl(cluster), "confirmed");
    const sigs = await conn.getSignaturesForAddress(pubkey, { limit: 25 }, "confirmed");
    const followedIds = new Set<string>();

    if (sigs.length) {
      const txs = await conn.getParsedTransactions(
        sigs.map((s) => s.signature),
        { commitment: "confirmed", maxSupportedTransactionVersion: 0 },
      );
      for (const tx of txs) {
        if (!tx || tx.meta?.err) continue;
        for (const memo of extractMemosFromParsedTx(tx)) {
          const parsed = parseFollowMemo(memo);
          if (parsed) followedIds.add(parsed.forecastId);
        }
      }
    }

    return NextResponse.json({
      address: pubkey.toBase58(),
      cluster,
      followedIds: [...followedIds],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to inspect wallet memos" },
      { status: 500 },
    );
  }
}
