import { SolanaLogo } from "@/components/BrandLogos";
import { ThesisClient } from "@/components/ThesisClient";
import { listForecasts } from "@/lib/forecasts/store";
import { buildInvestmentThesis, THESIS_CATALOG } from "@/lib/thesis/build";

export const dynamic = "force-dynamic";

export default async function ThesisPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const targetId = params.id || "collector-crypt";

  const forecasts = await listForecasts();
  const featuredForecast = forecasts.find((f) => f.payload.kind === "token") ?? null;

  let initialReport = null;
  if (process.env.COINGECKO_API_KEY?.trim()) {
    try {
      initialReport = await buildInvestmentThesis(targetId);
    } catch {
      initialReport = null;
    }
  }

  return (
    <section className="hero" style={{ paddingTop: 32, display: "grid", gap: 22 }}>
      <div>
        <span className="pill pill-blue" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <SolanaLogo size={13} />
          <span>Weekly Research Publication</span>
        </span>
        <h1 className="page-title">
          This Week&apos;s <em>Investment Thesis.</em>
        </h1>
        <p className="lead">
          Every week, Wissen runs the numbers across Solana and publishes one deep, plain-English research report
          covering cash inflows, liquidity vs activity, real protocol revenue, relative strength, and unlock risks.
        </p>
      </div>

      <ThesisClient
        featuredForecast={featuredForecast}
        catalog={THESIS_CATALOG}
        initialReport={initialReport}
      />
    </section>
  );
}
