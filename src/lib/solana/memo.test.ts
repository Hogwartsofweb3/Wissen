import { describe, expect, it } from "vitest";
import { explorerTxUrl } from "./config";
import { formatMemoText, parseWissenMemo } from "./memo";

describe("Solana Memo format and explorer URLs", () => {
  const hash = "a".repeat(64);

  it("round-trips a Wissen Memo payload", () => {
    const text = formatMemoText("w-2026-12-08-rwa", hash);
    expect(text).toBe(`wissen:v1|w-2026-12-08-rwa|${hash}`);
    expect(parseWissenMemo(text)).toEqual({
      version: "v1",
      forecastId: "w-2026-12-08-rwa",
      hash,
    });
  });

  it("rejects malformed memo strings", () => {
    expect(parseWissenMemo("hello world")).toBeNull();
    expect(parseWissenMemo("wissen:v1|id|not-a-sha256")).toBeNull();
  });

  it("builds cluster-specific Solana Explorer URLs", () => {
    expect(explorerTxUrl("sig123", "devnet")).toBe("https://explorer.solana.com/tx/sig123?cluster=devnet");
    expect(explorerTxUrl("sig123", "mainnet-beta")).toBe("https://explorer.solana.com/tx/sig123");
  });
});
