import Link from "next/link";
import { ScorecardClient } from "@/components/ScorecardClient";
import { listForecasts, summarizeScorecard } from "@/lib/forecasts/store";

export const dynamic = "force-dynamic";

export default async function ScorecardPage() {
  const forecasts = await listForecasts();
  const summary = summarizeScorecard(forecasts);

  return (
    <section className="hero" style={{ paddingTop: 40 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16 }}>
        <div>
          <span className="pill pill-blue">Expectation vs Reality</span>
          <h1 className="page-title">
            The public <em>Scorecard.</em>
          </h1>
          <p className="lead">
            Every thesis and sector rotation call Wissen logs is hashed into canonical JSON, stamped on Solana via the
            Memo program, and automatically graded Hit, Miss, or Open against fresh CoinGecko data.
          </p>
        </div>

        <Link href="/verify" className="btn btn-primary">
          Verify any stamp →
        </Link>
      </div>

      <ScorecardClient forecasts={forecasts} summary={summary} />
    </section>
  );
}
