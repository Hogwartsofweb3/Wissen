import { describe, expect, it } from "vitest";
import { canonicalJson, hashForecastPayload } from "./hash";

describe("canonicalJson and hashForecastPayload", () => {
  it("produces identical output regardless of key order at any nesting level", () => {
    const a = { b: 1, a: { z: true, m: [2, { y: "hi", x: "lo" }] }, c: undefined };
    const b = { a: { m: [2, { x: "lo", y: "hi" }], z: true }, b: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(hashForecastPayload(a).hash).toBe(hashForecastPayload(b).hash);
    expect(hashForecastPayload(a).hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("changes the hash when a single character or digit changes", () => {
    const h1 = hashForecastPayload({ entryPriceUsd: 10.0, symbol: "SOL" }).hash;
    const h2 = hashForecastPayload({ entryPriceUsd: 10.01, symbol: "SOL" }).hash;
    expect(h1).not.toBe(h2);
  });

  it("normalizes -0 to 0 and rejects non-finite numbers", () => {
    expect(canonicalJson(-0)).toBe("0");
    expect(() => canonicalJson(Number.NaN)).toThrow();
    expect(() => canonicalJson(Number.POSITIVE_INFINITY)).toThrow();
  });
});
