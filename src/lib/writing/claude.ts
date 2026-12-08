import { buildSystemPrompt, type DraftKind } from "./style";
import { verifyDraftNumbers, type NumberCheckResult } from "./numberCheck";

/**
 * Claude writing layer (SPEC Step 8).
 *
 * - Uses Anthropic Messages API (`ANTHROPIC_API_KEY` in `.env`, server-side only).
 * - Runs `verifyDraftNumbers` on every draft automatically.
 * - If Claude introduces any unverified number, sends one automatic correction
 *   pass listing the exact rejected tokens, then re-verifies.
 * - If `ANTHROPIC_API_KEY` is absent, falls back cleanly to a deterministic
 *   JSON-driven prose builder that STILL passes through `verifyDraftNumbers`.
 */

export const DEFAULT_CLAUDE_MODEL = "claude-sonnet-4-5-20250929";

export type GenerationResult = {
  title: string;
  body: string;
  provider: "claude" | "deterministic-fallback";
  model: string;
  attempts: number;
  numberCheck: NumberCheckResult;
};

async function callClaude(opts: {
  apiKey: string;
  model: string;
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
}): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": opts.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: 900,
      temperature: 0.2,
      system: opts.system,
      messages: opts.messages,
    }),
  });

  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    throw new Error(`Anthropic API ${res.status}: ${text}`);
  }

  const json = (await res.json()) as {
    content?: { type: string; text?: string }[];
  };
  const text = (json.content ?? [])
    .filter((b) => b.type === "text" && b.text)
    .map((b) => b.text!)
    .join("\n")
    .trim();

  if (!text) throw new Error("Anthropic API returned an empty message.");
  return text;
}

/** Deterministic fallback so the pipeline and number-check gate work even before ANTHROPIC_API_KEY is added. */
function buildDeterministicProse(kind: DraftKind, title: string, inputJson: Record<string, unknown>): string {
  if (kind === "weekly_note" && inputJson.report && typeof inputJson.report === "object") {
    const r = inputJson.report as {
      tokenCount?: number;
      trackedMcapNowUsd?: number;
      trackedMcap7dUsd?: number;
      leader?: string | null;
      sectors?: Array<{
        sector: string;
        tokenCount: number;
        mcapNowUsd: number;
        shareNowPct: number;
        deltaPp: number;
        deltaExLargestPp: number | null;
        indexEqualWeightPct: number;
        breadthUpPct: number;
        largest: { symbol: string; shareOfSectorPct: number } | null;
      }>;
    };
    const fmtM = (n: number) =>
      n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : `$${(n / 1e6).toFixed(1)}M`;
    const fmtPp = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(2)}pp`;
    const leader = r.sectors?.find((s) => s.sector === r.leader) ?? r.sectors?.[0];
    const laggard = r.sectors?.[r.sectors.length - 1];

    const lines = [
      `Across ${r.tokenCount ?? 0} verified Solana tokens, tracked market cap moved from ${fmtM(r.trackedMcap7dUsd ?? 0)} to ${fmtM(r.trackedMcapNowUsd ?? 0)} over the 7-day window.`,
    ];
    if (leader) {
      lines.push(
        `${leader.sector} led Solana sector rotation with ${fmtPp(leader.deltaPp)} to ${leader.shareNowPct.toFixed(1)}% share (${fmtM(leader.mcapNowUsd)} across ${leader.tokenCount} tokens).` +
          (leader.deltaExLargestPp !== null && leader.largest
            ? ` Excluding its largest token ${leader.largest.symbol.toUpperCase()} (${leader.largest.shareOfSectorPct.toFixed(0)}% of sector), the sector delta held at ${fmtPp(leader.deltaExLargestPp)}.`
            : "") +
          ` On the equal-weight scale check, ${leader.sector} returned ${leader.indexEqualWeightPct >= 0 ? "+" : ""}${leader.indexEqualWeightPct.toFixed(1)}% with ${Math.round(leader.breadthUpPct)}% of tokens positive.`,
      );
    }
    if (laggard && laggard !== leader) {
      lines.push(
        `At the opposite end, ${laggard.sector} posted ${fmtPp(laggard.deltaPp)} (${fmtM(laggard.mcapNowUsd)} across ${laggard.tokenCount} tokens, equal-weight ${laggard.indexEqualWeightPct >= 0 ? "+" : ""}${laggard.indexEqualWeightPct.toFixed(1)}%).`,
      );
    }
    lines.push("Research only, not financial advice. Data by CoinGecko API.");
    return lines.join("\n\n");
  }

  return `${title}\n\nDraft generated strictly from verified CoinGecko metrics.\n\nResearch only, not financial advice. Data by CoinGecko API.`;
}

export async function draftProseWithGate(opts: {
  kind: DraftKind;
  title: string;
  inputJson: Record<string, unknown>;
  instructions?: string;
}): Promise<GenerationResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  const model = process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_CLAUDE_MODEL;

  if (!apiKey) {
    const body = buildDeterministicProse(opts.kind, opts.title, opts.inputJson);
    const numberCheck = verifyDraftNumbers(body, opts.inputJson);
    return {
      title: opts.title,
      body,
      provider: "deterministic-fallback",
      model: "template-v1 (set ANTHROPIC_API_KEY for Claude)",
      attempts: 1,
      numberCheck,
    };
  }

  const system = buildSystemPrompt(opts.kind);
  const userPrompt = [
    `Title: ${opts.title}`,
    opts.instructions ? `Additional instructions: ${opts.instructions}` : "",
    "Write 2 to 3 concise paragraphs using ONLY numbers present in INPUT_JSON below.",
    "",
    "INPUT_JSON:",
    JSON.stringify(opts.inputJson, null, 2),
  ]
    .filter(Boolean)
    .join("\n");

  const messages: { role: "user" | "assistant"; content: string }[] = [{ role: "user", content: userPrompt }];
  let body = await callClaude({ apiKey, model, system, messages });
  let numberCheck = verifyDraftNumbers(body, opts.inputJson);
  let attempts = 1;

  // One automatic correction retry if the hard gate catches any mismatch or framing violation
  if (!numberCheck.passed) {
    attempts++;
    const issues = [
      ...numberCheck.rejected.map((r) => `- Unverified number "${r.raw}" (context: "${r.context}")`),
      ...numberCheck.complianceViolations.map((v) => `- Compliance violation: ${v}`),
    ].join("\n");

    messages.push({ role: "assistant", content: body });
    messages.push({
      role: "user",
      content: `The automated number-check gate REJECTED your draft for these exact items:\n${issues}\n\nRewrite the draft removing or correcting every flagged item so that 100% of numbers come verbatim from INPUT_JSON.`,
    });

    body = await callClaude({ apiKey, model, system, messages });
    numberCheck = verifyDraftNumbers(body, opts.inputJson);
  }

  return {
    title: opts.title,
    body,
    provider: "claude",
    model,
    attempts,
    numberCheck,
  };
}
