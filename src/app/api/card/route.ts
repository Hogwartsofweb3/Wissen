import { NextRequest, NextResponse } from "next/server";
import { getForecast, listForecasts, summarizeScorecard } from "@/lib/forecasts/store";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";

export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

const SOLANA_MARK = `<g transform="scale(0.042)">
  <path d="M64.6 237.9c2.4-2.4 5.7-3.8 9.2-3.8h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1l62.7-62.7z" fill="#00FFA3"/>
  <path d="M64.6 3.8C67.1 1.4 70.4 0 73.8 0h317.4c5.8 0 8.7 7 4.6 11.1l-62.7 62.7c-2.4 2.4-5.7 3.8-9.2 3.8H6.5c-5.8 0-8.7-7-4.6-11.1L64.6 3.8z" fill="#00FFA3"/>
  <path d="M333.1 120.1c-2.4-2.4-5.7-3.8-9.2-3.8H6.5c-5.8 0-8.7 7-4.6 11.1l62.7 62.7c2.4 2.4 5.7 3.8 9.2 3.8h317.4c5.8 0 8.7-7 4.6-11.1l-62.7-62.7z" fill="#9945FF"/>
</g>`;

const CG_MARK = `<g>
  <circle cx="8" cy="8" r="7.5" fill="#8DC63F" stroke="#0B1F4B" stroke-width="1.3"/>
  <circle cx="9.8" cy="6.6" r="2.1" fill="#FFFFFF"/>
  <circle cx="10.2" cy="6.6" r="1.1" fill="#0B1F4B"/>
</g>`;

function svgFrame(body: string, width: number, height: number): string {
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
  <g transform="translate(${width - 216}, ${height - 51})">${CG_MARK}</g>
  <text x="${width - 48}" y="${height - 38}" text-anchor="end" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="700" fill="#1D4ED8">Data by CoinGecko API</text>
</svg>`;
}

/**
 * Generates crisp vector share cards (SPEC Section 3.8):
 *   /api/card?type=scorecard[&format=square]
 *   /api/card?type=sector[&format=square]
 *   /api/card?type=call&id=<forecast-id>[&format=square]
 *
 * All text is strictly sized inside safe inner margins (48px..width-48px)
 * so nothing ever overflows a card border.
 */
export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") || "scorecard";
  const id = req.nextUrl.searchParams.get("id") || "";
  const isSquare = req.nextUrl.searchParams.get("format") === "square";
  const W = 800;
  const H = isSquare ? 800 : 420;
  const yShift = isSquare ? 155 : 0;

  let svg = "";

  if (type === "call" && id) {
    const rec = await getForecast(id);
    if (!rec) {
      return NextResponse.json({ error: `Forecast "${id}" not found` }, { status: 404 });
    }
    const status = rec.score?.status ?? "Open";
    const p = rec.payload;
    const title = clip(
      p.kind === "token"
        ? `${p.tokenName} (${p.symbol.toUpperCase()})`
        : `${p.sector} Sector Call`,
      34,
    );
    const sub = clip(
      p.kind === "token"
        ? `Entry $${p.entryPriceUsd}  ·  Target $${p.targetPriceUsd}  ·  Wrong below $${p.invalidationPriceUsd}`
        : `Start ${p.baselineSharePct.toFixed(1)}% share  ·  Goal ${p.targetDeltaPp >= 0 ? "+" : ""}${p.targetDeltaPp.toFixed(2)}pp  ·  ${p.horizonDays} days`,
      62,
    );
    const clusterLabel = rec.stamp?.cluster === "mainnet-beta" ? "SOLANA MAINNET" : "SOLANA DEVNET";

    svg = svgFrame(
      `
      <rect x="48" y="${46 + yShift * 0.2}" width="150" height="32" rx="16" fill="#0B1F4B"/>
      <text x="123" y="${67 + yShift * 0.2}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#F7F5EF">WISSEN · ${esc(p.sector.toUpperCase())}</text>
      <rect x="208" y="${46 + yShift * 0.2}" width="92" height="32" rx="16" fill="${status === "Hit" ? "#1D4ED8" : "#EBF1FE"}" stroke="#0B1F4B" stroke-width="2"/>
      <text x="254" y="${67 + yShift * 0.2}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="${status === "Hit" ? "#FFFFFF" : "#0B1F4B"}">${esc(status.toUpperCase())}</text>
      ${
        rec.stamp
          ? `<g transform="translate(520, ${44 + yShift * 0.2}) rotate(-1.6)">
               <rect width="230" height="34" rx="9" fill="#0B1F4B" stroke="#1D4ED8" stroke-width="2"/>
               <g transform="translate(12, 10)">${SOLANA_MARK}</g>
               <text x="126" y="22" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF">VERIFIED · ${esc(clusterLabel)}</text>
             </g>`
          : ""
      }
      <text x="48" y="${138 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="34" font-weight="800" fill="#0B1F4B">${esc(title)}</text>
      <text x="48" y="${174 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="18" font-weight="700" fill="#1D4ED8">${esc(sub)}</text>
      <rect x="48" y="${204 + yShift}" width="704" height="84" rx="12" fill="#F2F5FC" stroke="#0B1F4B" stroke-width="1.5"/>
      <text x="66" y="${234 + yShift}" font-family="ui-monospace, monospace" font-size="12" font-weight="700" fill="#0B1F4B">SHA-256: ${esc(rec.hash.slice(0, 44))}…</text>
      <text x="66" y="${262 + yShift}" font-family="ui-monospace, monospace" font-size="12" fill="#47587A">MEMO TX: ${esc(rec.stamp ? rec.stamp.signature.slice(0, 44) + "…" : "Pending stamp")}</text>
      <text x="48" y="${324 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600" fill="#47587A">ID: ${esc(rec.id)} · Logged ${esc(p.createdAt.slice(0, 10))} · Ends ${esc(p.expiresAt.slice(0, 10))}</text>
    `,
      W,
      H,
    );
  } else if (type === "sector") {
    const rot = await readShortReport<RotationResult>("rotation-latest");
    const sectors = rot?.report.sectors.slice(0, 4) ?? [
      { sector: "RWA", deltaPp: 0.71, shareNowPct: 13.6, tokenCount: 29, deltaExLargestPp: 0.42 },
      { sector: "DePIN", deltaPp: 0.14, shareNowPct: 8.4, tokenCount: 14, deltaExLargestPp: 0.09 },
      { sector: "DeFi", deltaPp: -0.22, shareNowPct: 24.1, tokenCount: 21, deltaExLargestPp: -0.11 },
      { sector: "Memecoins", deltaPp: -0.45, shareNowPct: 38.2, tokenCount: 16, deltaExLargestPp: -0.31 },
    ];
    const leader = sectors[0];
    const name = leader?.sector ?? "RWA";
    const delta = leader ? `${leader.deltaPp >= 0 ? "+" : ""}${leader.deltaPp.toFixed(2)}pp` : "+0.71pp";
    const trackedUsd = rot?.report.trackedMcapNowUsd
      ? `$${(rot.report.trackedMcapNowUsd / 1e9).toFixed(2)}B`
      : "$6.60B";
    const totalCoins = rot?.report.tokenCount ?? 86;
    const maxAbs = Math.max(0.5, ...sectors.map((s) => Math.abs(s.deltaPp)));

    const barsSvg = sectors
      .map((s, idx) => {
        const y = 186 + yShift + idx * 36;
        const barW = Math.max(14, Math.round((Math.abs(s.deltaPp) / maxAbs) * 190));
        const pos = s.deltaPp >= 0;
        const fill = pos ? "#1D4ED8" : "#0B1F4B";
        const deltaStr = `${pos ? "+" : ""}${s.deltaPp.toFixed(2)}pp`;
        return `
          <rect x="48" y="${y}" width="704" height="30" rx="8" fill="${idx === 0 ? "#EBF1FE" : "#FFFFFF"}" stroke="#0B1F4B" stroke-width="1.35"/>
          <text x="64" y="${y + 20}" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="800" fill="#0B1F4B">${esc(s.sector)}</text>
          <text x="176" y="${y + 20}" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="600" fill="#47587A">${s.shareNowPct.toFixed(1)}% share · ${s.tokenCount} coins</text>
          <rect x="370" y="${y + 8}" width="${barW}" height="14" rx="5" fill="${fill}"/>
          <text x="736" y="${y + 20}" text-anchor="end" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="800" fill="${fill}">${esc(deltaStr)}</text>
        `;
      })
      .join("");

    svg = svgFrame(
      `
      <rect x="48" y="${42 + yShift * 0.2}" width="268" height="30" rx="15" fill="#0B1F4B"/>
      <text x="182" y="${62 + yShift * 0.2}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="800" fill="#F7F5EF">WISSEN · 7-DAY MARKET SHARE DATA</text>
      <text x="752" y="${62 + yShift * 0.2}" text-anchor="end" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="700" fill="#47587A">${esc(trackedUsd)} tracked · ${totalCoins} Solana coins</text>
      <text x="48" y="${124 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="38" font-weight="800" fill="#0B1F4B">Leader: ${esc(name)} <tspan fill="#1D4ED8">${esc(delta)}</tspan></text>
      <text x="48" y="${154 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="600" fill="#47587A">Safety filters: Solana Liq >= $250k · 24h Vol >= $25k · Pool Age >= 14d · MCap >= $1M</text>
      ${barsSvg}
    `,
      W,
      H,
    );
  } else {
    const all = await listForecasts();
    const s = summarizeScorecard(all);
    const rate = s.hitRatePct === null ? `${s.open} OPEN` : `${s.hitRatePct.toFixed(0)}% HIT`;

    svg = svgFrame(
      `
      <rect x="48" y="${46 + yShift * 0.2}" width="220" height="32" rx="16" fill="#0B1F4B"/>
      <text x="158" y="${67 + yShift * 0.2}" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#F7F5EF">WISSEN · PUBLIC SCORECARD</text>
      <g transform="translate(524, ${44 + yShift * 0.2}) rotate(-1.6)">
        <rect width="226" height="34" rx="9" fill="#0B1F4B" stroke="#1D4ED8" stroke-width="2"/>
        <g transform="translate(12, 10)">${SOLANA_MARK}</g>
        <text x="124" y="22" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF">${s.stamped}/${s.total} SOLANA STAMPED</text>
      </g>
      <text x="48" y="${138 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="36" font-weight="800" fill="#0B1F4B">Solana research that <tspan fill="#1D4ED8">gets graded.</tspan></text>
      <text x="48" y="${172 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="17" font-weight="600" fill="#47587A">Every call is locked on Solana and scored publicly against fresh data.</text>
      <rect x="48" y="${202 + yShift}" width="220" height="108" rx="14" fill="#0B1F4B"/>
      <text x="68" y="${232 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#9EB8EE">TRACK RECORD</text>
      <text x="68" y="${278 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="30" font-weight="800" fill="#FFFFFF">${esc(rate)}</text>
      <rect x="290" y="${202 + yShift}" width="220" height="108" rx="14" fill="#EBF1FE" stroke="#0B1F4B" stroke-width="2"/>
      <text x="310" y="${232 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#47587A">RESULTS</text>
      <text x="310" y="${276 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="22" font-weight="800" fill="#0B1F4B">${s.hits} Hit · ${s.misses} Miss · ${s.open} Open</text>
      <rect x="532" y="${202 + yShift}" width="220" height="108" rx="14" fill="#FFFFFF" stroke="#0B1F4B" stroke-width="2"/>
      <text x="552" y="${232 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="800" fill="#47587A">ON-CHAIN PROOF</text>
      <text x="552" y="${268 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="20" font-weight="800" fill="#1D4ED8">Solana Memo</text>
      <text x="552" y="${292 + yShift}" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600" fill="#47587A">Never edited, only scored</text>
    `,
      W,
      H,
    );
  }

  return new NextResponse(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    },
  });
}
