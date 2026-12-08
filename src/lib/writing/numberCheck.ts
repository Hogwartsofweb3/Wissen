/**
 * Hard Number-Check Gate (SPEC Rules 1, 2 & 9).
 *
 * "Code computes every number. The AI only writes prose. A script extracts
 *  every number from a draft and verifies it against the JSON. Any mismatch
 *  rejects the draft."
 */

export type JsonNumberEntry = {
  path: string;
  value: number;
};

export type ExtractedNumber = {
  raw: string;
  /** Numeric value after expanding k/M/B/T suffix. */
  value: number;
  /** Explicit '+' or '-' sign if present in prose. */
  explicitSign: "+" | "-" | null;
  /** Half-ULP rounding tolerance at the printed precision (scaled by suffix). */
  tolerance: number;
  context: string;
};

export type VerifiedNumber = ExtractedNumber & {
  matchedPath: string;
  matchedValue: number;
};

export type NumberCheckResult = {
  passed: boolean;
  checkedCount: number;
  verified: VerifiedNumber[];
  rejected: ExtractedNumber[];
  complianceViolations: string[];
};

const SCALE: Record<string, number> = {
  k: 1e3,
  K: 1e3,
  m: 1e6,
  M: 1e6,
  b: 1e9,
  B: 1e9,
  t: 1e12,
  T: 1e12,
};

/** Recursively collects every finite numeric value and its JSON path. */
export function collectJsonNumbers(data: unknown, prefix = "$"): JsonNumberEntry[] {
  const out: JsonNumberEntry[] = [];
  function walk(val: unknown, path: string) {
    if (typeof val === "number" && Number.isFinite(val)) {
      out.push({ path, value: val });
      return;
    }
    if (Array.isArray(val)) {
      val.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (val && typeof val === "object") {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        walk(v, `${path}.${k}`);
      }
    }
  }
  walk(data, prefix);
  return out;
}

/** Collects strings (IDs, dates, symbols) from the JSON so date/ID fragments aren't misread as metrics. */
function collectJsonStrings(data: unknown): string[] {
  const out: string[] = [];
  function walk(val: unknown) {
    if (typeof val === "string") out.push(val);
    else if (Array.isArray(val)) val.forEach(walk);
    else if (val && typeof val === "object") Object.values(val as Record<string, unknown>).forEach(walk);
  }
  walk(data);
  return out;
}

/**
 * Masks non-metric tokens that contain digits (URLs, SHA-256 hex hashes,
 * ISO timestamps present in JSON, standard timeframe labels like 24h / 7d,
 * and technical terms like SHA-256 or Web3) before extracting numeric claims.
 */
function maskNonMetricTokens(text: string, jsonStrings: string[]): string {
  let masked = text;
  // Mask URLs
  masked = masked.replace(/https?:\/\/\S+/g, (m) => " ".repeat(m.length));
  // Mask 64-char hex hashes & long base58 signatures/addresses
  masked = masked.replace(/\b[a-f0-9]{16,64}\b/gi, (m) => " ".repeat(m.length));
  // Mask explicit forecast IDs / string identifiers that exist verbatim in the JSON
  const exactIds = jsonStrings.filter((s) => /\d/.test(s) && s.length >= 6 && !/^\d+(\.\d+)?$/.test(s));
  for (const id of exactIds) {
    if (masked.includes(id)) {
      masked = masked.split(id).join(" ".repeat(id.length));
    }
  }
  // Mask ISO dates (YYYY-MM-DD) when the same date exists in JSON timestamps
  const isoDatesInJson = new Set<string>();
  for (const s of jsonStrings) {
    const matches = s.match(/\b20\d{2}-\d{2}-\d{2}\b/g);
    if (matches) matches.forEach((d) => isoDatesInJson.add(d));
  }
  for (const d of isoDatesInJson) {
    masked = masked.split(d).join(" ".repeat(d.length));
  }
  // Mask standard technical/standard tokens (SHA-256, Web3, ERC-20, SPL, v1, 24h, 7d, 7-day, 24-hour)
  masked = masked.replace(/\b(?:SHA-256|Web3|Layer\s*1|L1|L2|v\d+|24h|24-hour|7d|7-day|30d|30-day)\b/gi, (m) =>
    " ".repeat(m.length),
  );
  // Mask standalone calendar years (e.g. 2026) when that year appears in JSON timestamps
  const yearsInJson = new Set<string>();
  for (const d of isoDatesInJson) yearsInJson.add(d.slice(0, 4));
  for (const y of yearsInJson) {
    masked = masked.replace(new RegExp(`\\b${y}\\b`, "g"), " ".repeat(y.length));
  }
  return masked;
}

/** Extracts every numeric claim from draft prose along with its rounding tolerance. */
export function extractNumbersFromDraft(draft: string, jsonStrings: string[] = []): ExtractedNumber[] {
  const masked = maskNonMetricTokens(draft, jsonStrings);
  // Matches optional sign, optional $, digits with optional commas and decimals, optional k/M/B/T suffix, optional % or pp
  const regex = /(?<![A-Za-z0-9_])([+-])?\$?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?([kKmMbBtT])?(%|pp)?(?![A-Za-z0-9_])/g;
  const results: ExtractedNumber[] = [];

  for (const match of masked.matchAll(regex)) {
    const raw = match[0];
    const index = match.index ?? 0;
    const signStr = match[1] as "+" | "-" | undefined;
    const intPart = match[2].replace(/,/g, "");
    const fracPart = match[3] ?? "";
    const suffix = match[4] ?? "";
    const baseNum = Number(`${intPart}${fracPart ? `.${fracPart}` : ""}`);
    if (!Number.isFinite(baseNum)) continue;

    const mult = suffix ? SCALE[suffix] : 1;
    const signed = signStr === "-" ? -baseNum * mult : baseNum * mult;

    // Rounding tolerance: half of the least-significant printed digit (plus tiny float epsilon).
    // Example: "$898.5M" -> 1 decimal in millions -> 0.05M = 50,000 (+5% cushion for banker's rounding).
    const decimals = fracPart.length;
    const lsd = Math.pow(10, -decimals) * mult;
    const tolerance = lsd * 0.55 + Math.abs(signed) * 1e-9;

    const start = Math.max(0, index - 28);
    const end = Math.min(draft.length, index + raw.length + 28);
    const context = draft.slice(start, end).replace(/\s+/g, " ").trim();

    results.push({
      raw,
      value: signed,
      explicitSign: signStr ?? null,
      tolerance,
      context,
    });
  }

  return results;
}

/** Checks SPEC Section 9 compliance framing (never says "buy", must not offer financial advice). */
export function checkComplianceFraming(draft: string): string[] {
  const violations: string[] = [];
  if (/\b(?:strong\s+buy|buy\s+now|buy\s+signal|should\s+buy|recommend(?:s|ed|ing)?\s+buying|must\s+buy)\b/i.test(draft)) {
    violations.push('Draft contains directive "buy" language (violates SPEC Section 9: Wissen never says "buy").');
  }
  return violations;
}

/**
 * Verifies every number in `draft` against the structured `inputJson`.
 * Also enforces SPEC Section 9 framing rules.
 * Any single unverified number rejects the draft (`passed: false`).
 */
export function verifyDraftNumbers(draft: string, inputJson: unknown): NumberCheckResult {
  const allowed = collectJsonNumbers(inputJson);
  const jsonStrings = collectJsonStrings(inputJson);
  const extracted = extractNumbersFromDraft(draft, jsonStrings);

  const verified: VerifiedNumber[] = [];
  const rejected: ExtractedNumber[] = [];

  for (const item of extracted) {
    let matched: JsonNumberEntry | null = null;

    for (const candidate of allowed) {
      // Exact sign match first
      if (Math.abs(candidate.value - item.value) <= item.tolerance) {
        matched = candidate;
        break;
      }
      // If prose omitted an explicit sign (e.g. "fell 4.7%"), allow matching Math.abs(candidate.value).
      // Never allow explicit "+" in prose to match a negative JSON number!
      if (item.explicitSign === null && Math.abs(Math.abs(candidate.value) - item.value) <= item.tolerance) {
        matched = candidate;
        break;
      }
    }

    if (matched) {
      verified.push({ ...item, matchedPath: matched.path, matchedValue: matched.value });
    } else {
      rejected.push(item);
    }
  }

  const complianceViolations = checkComplianceFraming(draft);

  return {
    passed: rejected.length === 0 && complianceViolations.length === 0,
    checkedCount: extracted.length,
    verified,
    rejected,
    complianceViolations,
  };
}
