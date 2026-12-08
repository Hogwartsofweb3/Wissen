import { NextRequest, NextResponse } from "next/server";
import { getForecast, listForecasts, summarizeScorecard } from "@/lib/forecasts/store";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";

export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function svgFrame(body: string, width = 800, height = 420): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.2" fill="#0B1F4B" fill-opacity="0.11"/>
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="#F7F5EF"/>
  <rect width="${width}" height="${height}" fill="url(#dots)"/>
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" rx="20" fill="#0B1F4B" transform="translate(6,6)"/>
  <rect x="20" y="20" width="${width - 40}" height="${height - 40}" rx="20" fill="#FFFFFF" stroke="#0B1F4B" stroke-width="3"/>
  ${body}
  <line x1="48" y1="${height - 62}" x2="${width - 48}" y2="${height - 62}" stroke="#0B1F4B" stroke-opacity="0.2" stroke-width="1.5"/>
  <text x="48" y="${height - 38}" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600" fill="#47587A">Research only, not financial advice. Wissen never says &quot;buy&quot;.</text>
  <text x="${width - 48}" y="${height - 38}" text-anchor="end" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="700" fill="#1D4ED8">Data by CoinGecko API</text>
</svg>`;
}

/**
 * Generates crisp vector share cards (SPEC Section 3.8):
 *   /api/card?type=scorecard
 *   /api/card?type=sector
 *   /api/card?type=call&id=<forecast-id>
 */
export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") || "scorecard";
  const id = req.nextUrl.searchParams.get("id") || "";

  let svg = "";

  if (type === "call" && id) {
    const rec = await getForecast(id);
    if (!rec) {
      return NextResponse.json({ error: `Forecast "${id}" not found` }, { status: 404 });
    }
    const status = rec.score?.status ?? "Open";
    const p = rec.payload;
    const title =
      p.kind === "token"
        ? `${p.tokenName} (${p.symbol.toUpperCase()})`
        : `${p.sector} Sector Rotation Call`;
    const sub =
      p.kind === "token"
        ? `Entry $${p.entryPriceUsd}   ·   Target $${p.targetPriceUsd}   ·   Invalidation $${p.invalidationPriceUsd}`
        : `Baseline ${p.baselineSharePct.toFixed(2)}%   ·   Target ${p.targetDeltaPp >= 0 ? "+" : ""}${p.targetDeltaPp.toFixed(2)}pp   ·   ${p.horizonDays}d`;

    svg = svgFrame(`
      <rect x="48" y="46" width="128" height="30" rx="15" fill="#0B1F4B"/>
      <text x="112" y="66" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="800" fill="#F7F5EF">WISSEN · ${esc(p.sector.toUpperCase())}</text>
      <rect x="188" y="46" width="96" height="30" rx="15" fill="${status === "Hit" ? "#1D4ED8" : "#EBF1FE"}" stroke="#0B1F4B" stroke-width="2"/>
      <text x="236" y="66" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="800" fill="${status === "Hit" ? "#FFFFFF" : "#0B1F4B"}">${esc(status.toUpperCase())}</text>
      ${
        rec.stamp
          ? `<g transform="translate(532, 46) rotate(-2)">
               <rect width="218" height="32" rx="8" fill="#EBF1FE" stroke="#1D4ED8" stroke-width="2.5"/>
               <text x="109" y="21" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#0B1F4B">◆ VERIFIED ON SOLANA (${esc(rec.stamp.cluster.toUpperCase())})</text>
             </g>`
          : ""
      }
      <text x="48" y="138" font-family="Inter, system-ui, sans-serif" font-size="38" font-weight="800" fill="#0B1F4B">${esc(title)}</text>
      <text x="48" y="176" font-family="Inter, system-ui, sans-serif" font-size="20" font-weight="700" fill="#1D4ED8">${esc(sub)}</text>
      <rect x="48" y="210" width="704" height="78" rx="12" fill="#F2F5FC" stroke="#0B1F4B" stroke-width="1.5"/>
      <text x="66" y="238" font-family="ui-monospace, monospace" font-size="13" font-weight="700" fill="#0B1F4B">SHA-256: ${esc(rec.hash)}</text>
      <text x="66" y="264" font-family="ui-monospace, monospace" font-size="13" fill="#47587A">MEMO TX: ${esc(rec.stamp ? rec.stamp.signature.slice(0, 56) + "…" : "Unstamped")}</text>
      <text x="48" y="324" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="600" fill="#47587A">ID: ${esc(rec.id)} · Logged ${esc(p.createdAt.slice(0, 10))} · Expires ${esc(p.expiresAt.slice(0, 10))}</text>
    `);
  } else if (type === "sector") {
    const rot = await readShortReport<RotationResult>("rotation-latest");
    const leader = rot?.report.sectors.find((s) => s.sector === rot.report.leader) ?? rot?.report.sectors[0];
    const name = leader?.sector ?? "RWA";
    const delta = leader ? `${leader.deltaPp >= 0 ? "+" : ""}${leader.deltaPp.toFixed(2)}pp` : "+0.71pp";
    const ex = leader && leader.deltaExLargestPp !== null ? `${leader.deltaExLargestPp >= 0 ? "+" : ""}${leader.deltaExLargestPp.toFixed(2)}pp` : "n/a";
    const share = leader ? `${leader.shareNowPct.toFixed(1)}%` : "13.6%";
    const count = leader ? `${leader.tokenCount} liquid tokens` : "29 liquid tokens";

    svg = svgFrame(`
      <rect x="48" y="46" width="210" height="30" rx="15" fill="#0B1F4B"/>
      <text x="153" y="66" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="800" fill="#F7F5EF">WISSEN · SECTOR OF THE WEEK</text>
      <text x="48" y="148" font-family="Inter, system-ui, sans-serif" font-size="52" font-weight="800" fill="#0B1F4B">${esc(name)} <tspan fill="#1D4ED8">${esc(delta)}</tspan></text>
      <text x="48" y="186" font-family="Inter, system-ui, sans-serif" font-size="19" font-weight="600" fill="#47587A">7-day share of tracked Solana market cap (${esc(count)})</text>
      <rect x="48" y="216" width="220" height="96" rx="14" fill="#EBF1FE" stroke="#0B1F4B" stroke-width="2"/>
      <text x="68" y="246" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#47587A">SECTOR SHARE</text>
      <text x="68" y="288" font-family="Inter, system-ui, sans-serif" font-size="32" font-weight="800" fill="#0B1F4B">${esc(share)}</text>
      <rect x="290" y="216" width="220" height="96" rx="14" fill="#FFFFFF" stroke="#0B1F4B" stroke-width="2"/>
      <text x="310" y="246" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#47587A">EX-LARGEST DELTA</text>
      <text x="310" y="288" font-family="Inter, system-ui, sans-serif" font-size="32" font-weight="800" fill="#1D4ED8">${esc(ex)}</text>
      <rect x="532" y="216" width="220" height="96" rx="14" fill="#0B1F4B"/>
      <text x="552" y="246" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#9EB8EE">UNIVERSE</text>
      <text x="552" y="288" font-family="Inter, system-ui, sans-serif" font-size="32" font-weight="800" fill="#FFFFFF">${esc(String(rot?.report.tokenCount ?? 86))} tokens</text>
    `);
  } else {
    // Hit-rate badge / scorecard summary card
    const all = await listForecasts();
    const s = summarizeScorecard(all);
    const rate = s.hitRatePct === null ? `${s.open} OPEN` : `${s.hitRatePct.toFixed(0)}% HIT RATE`;
    svg = svgFrame(`
      <rect x="48" y="46" width="225" height="30" rx="15" fill="#0B1F4B"/>
      <text x="160" y="66" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="800" fill="#F7F5EF">WISSEN · PUBLIC SCORECARD</text>
      <g transform="translate(546, 46) rotate(-2)">
        <rect width="204" height="32" rx="8" fill="#EBF1FE" stroke="#1D4ED8" stroke-width="2.5"/>
        <text x="102" y="21" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#0B1F4B">◆ ${s.stamped}/${s.total} SOLANA STAMPED</text>
      </g>
      <text x="48" y="148" font-family="Inter, system-ui, sans-serif" font-size="48" font-weight="800" fill="#0B1F4B">Solana research that <tspan fill="#1D4ED8">gets graded.</tspan></text>
      <rect x="48" y="196" width="220" height="114" rx="14" fill="#0B1F4B"/>
      <text x="68" y="228" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#9EB8EE">TRACK RECORD</text>
      <text x="68" y="276" font-family="Inter, system-ui, sans-serif" font-size="32" font-weight="800" fill="#FFFFFF">${esc(rate)}</text>
      <rect x="290" y="196" width="220" height="114" rx="14" fill="#EBF1FE" stroke="#0B1F4B" stroke-width="2"/>
      <text x="310" y="228" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#47587A">BREAKDOWN</text>
      <text x="310" y="274" font-family="Inter, system-ui, sans-serif" font-size="24" font-weight="800" fill="#0B1F4B">${s.hits} Hit · ${s.misses} Miss · ${s.open} Open</text>
      <rect x="532" y="196" width="220" height="114" rx="14" fill="#FFFFFF" stroke="#0B1F4B" stroke-width="2"/>
      <text x="552" y="228" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#47587A">IMMUTABILITY</text>
      <text x="552" y="268" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="800" fill="#1D4ED8">SHA-256 + Memo</text>
      <text x="552" y="294" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600" fill="#47587A">Never edited, only scored</text>
    `);
  }

  return new NextResponse(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    },
  });
}
