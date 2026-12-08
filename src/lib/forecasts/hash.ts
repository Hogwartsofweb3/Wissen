import { createHash } from "node:crypto";

/**
 * Deterministic canonical JSON serialization and SHA-256 hashing (SPEC Section 10).
 *
 * Rules:
 * - Object keys are sorted lexicographically at every nesting level.
 * - Undefined object properties are omitted (matching standard JSON).
 * - Arrays preserve order; elements are recursively canonicalized.
 * - Numbers must be finite; -0 is normalized to 0.
 * - No extra whitespace (compact JSON).
 *
 * Anyone can recompute the exact SHA-256 hash of a forecast payload and match
 * it against the Solana Memo transaction.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "boolean" || t === "string") return JSON.stringify(value);
  if (t === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(`Non-finite number cannot be canonicalized: ${String(value)}`);
    }
    return Object.is(value, -0) ? "0" : JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map((item) => (item === undefined ? "null" : canonicalJson(item))).join(",") + "]";
  }
  if (t === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    return "{" + keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",") + "}";
  }
  throw new Error(`Unsupported value type in canonicalJson: ${t}`);
}

/** Computes the lowercase 64-char hex SHA-256 digest of a canonical JSON record. */
export function hashForecastPayload(payload: unknown): { canonical: string; hash: string } {
  const canonical = canonicalJson(payload);
  const hash = createHash("sha256").update(canonical, "utf8").digest("hex");
  return { canonical, hash };
}
