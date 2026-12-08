import { describe, expect, it } from "vitest";
import { actionHeaders, BLOCKCHAIN_IDS, formatFollowMemo, parseFollowMemo } from "./actions";

describe("Solana Actions / Blinks helpers", () => {
  const hash = "f".repeat(64);

  it("round-trips a research follow memo", () => {
    const text = formatFollowMemo("w-2026-12-08-token-cards", hash);
    expect(text).toBe(`wissen:follow:v1|w-2026-12-08-token-cards|${"f".repeat(16)}`);
    expect(parseFollowMemo(text)).toEqual({
      forecastId: "w-2026-12-08-token-cards",
      hashPrefix: "f".repeat(16),
    });
  });

  it("rejects non-follow memos", () => {
    expect(parseFollowMemo(`wissen:v1|id|${hash}`)).toBeNull();
    expect(parseFollowMemo("random memo")).toBeNull();
  });

  it("emits spec-compliant Actions v2.2 CORS and CAIP-2 headers", () => {
    const dev = actionHeaders("devnet");
    expect(dev["Access-Control-Allow-Origin"]).toBe("*");
    expect(dev["X-Action-Version"]).toBe("2.2");
    expect(dev["X-Blockchain-Ids"]).toBe(BLOCKCHAIN_IDS.devnet);

    const main = actionHeaders("mainnet-beta");
    expect(main["X-Blockchain-Ids"]).toBe(BLOCKCHAIN_IDS["mainnet-beta"]);
  });
});
