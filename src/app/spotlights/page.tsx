import { SpotlightsClient } from "@/components/SpotlightsClient";
import type { SpotlightsResult } from "@/lib/modules/spotlights";
import { readShortReport } from "@/lib/reports/cache";

export const dynamic = "force-dynamic";

export default async function SpotlightsPage() {
  const data = await readShortReport<SpotlightsResult>("spotlights-latest");

  return (
    <section className="hero" style={{ paddingTop: 32, display: "grid", gap: 24 }}>
      <div>
        <span className="pill pill-blue">Two Daily Picks · Safety Checked</span>
        <h1 className="page-title">
          Daily Altcoin <em>Spotlights.</em>
        </h1>
        <p className="lead">
          Two active Solana coins picked each day from the leading sectors. Every pick is checked for real Solana
          liquidity, pool age, top-10 holder share, and token safety flags. Research only, never financial advice.
        </p>
      </div>

      <SpotlightsClient initial={data} />
    </section>
  );
}
