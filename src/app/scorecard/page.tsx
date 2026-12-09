import Link from "next/link";
import { SolanaLogo } from "@/components/BrandLogos";
import { ScorecardClient } from "@/components/ScorecardClient";
import { listForecasts, summarizeScorecard } from "@/lib/forecasts/store";

export const dynamic = "force-dynamic";

export default async function ScorecardPage() {
  const forecasts = await listForecasts();
  const summary = summarizeScorecard(forecasts);

  return (
    <section className="hero" style={{ paddingTop: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
        <div>
          <span className="pill pill-blue" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <SolanaLogo size={13} />
            <span>Expectation vs Reality</span>
          </span>
          <h1 className="page-title">
            The public <em>Scorecard.</em>
          </h1>
          <p className="lead">
            Every call Wissen makes is locked on the Solana blockchain before it plays out, then automatically graded as
            Hit, Miss, or Open against fresh CoinGecko prices.
          </p>
        </div>

        <Link href="/verify" className="btn btn-primary">
          <SolanaLogo size={14} />
          <span>Verify &amp; Share →</span>
        </Link>
      </div>

      <ScorecardClient forecasts={forecasts} summary={summary} />
    </section>
  );
}
