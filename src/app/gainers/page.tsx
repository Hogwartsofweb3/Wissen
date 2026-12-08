import { promises as fs } from "node:fs";
import path from "node:path";
import { GainersClient } from "@/components/GainersClient";
import type { GainersLosersResult } from "@/lib/gainers/build";

export const dynamic = "force-dynamic";

async function loadCachedGainers(): Promise<GainersLosersResult | null> {
  try {
    const file = path.resolve(/*turbopackIgnore: true*/ process.cwd(), ".cache", "reports", "gainers-latest.json");
    const raw = await fs.readFile(file, "utf8");
    const parsed = JSON.parse(raw) as GainersLosersResult;
    if (Date.now() - Date.parse(parsed.generatedAt) < 23 * 3600 * 1000) return parsed;
    return null;
  } catch {
    return null;
  }
}

export default async function GainersPage() {
  const initial = await loadCachedGainers();

  return (
    <section className="hero" style={{ paddingTop: 40 }}>
      <span className="pill pill-blue">Filtered Solana Movers</span>
      <h1 className="page-title">
        Top 10 weekly <em>gainers &amp; losers.</em>
      </h1>
      <p className="lead">
        No micro-cap wash-traded junk. Every mover below has verified Solana DEX liquidity, 24-hour onchain volume, and
        a pool age above our published thresholds.
      </p>

      <GainersClient initial={initial} />
    </section>
  );
}
