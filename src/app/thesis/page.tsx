import { SolanaLogo } from "@/components/BrandLogos";
import { ThesisClient } from "@/components/ThesisClient";
import { listForecasts } from "@/lib/forecasts/store";
import { buildInvestmentThesis, THESIS_CATALOG } from "@/lib/thesis/build";
import { resolveWeeklyFeaturedPick } from "@/lib/thesis/schedule";

export const dynamic = "force-dynamic";

export default async function ThesisPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const weeklySchedule = await resolveWeeklyFeaturedPick();
  const targetId = params.id?.trim() || weeklySchedule.coinId;

  const forecasts = await listForecasts();
  const featuredForecast =
    forecasts.find((f) => f.payload.kind === "token" && f.payload.tokenId === targetId) ??
    forecasts.find((f) => f.payload.kind === "token") ??
    null;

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
          <span>Weekly Research Publication · Refreshes Every Monday 00:00 UTC</span>
        </span>
        <h1 className="page-title">
          This Week&apos;s <em>Investment Thesis.</em>
        </h1>
        <p className="lead">
          Every Monday at 00:00 UTC, Wissen locks one featured Solana coin for the week while its live CoinGecko and
          DefiLlama numbers update continuously. A token only repeats a second week if it passes all 4 verifiable
          high-conviction data gates.
        </p>
      </div>

      <ThesisClient
        featuredForecast={featuredForecast}
        catalog={THESIS_CATALOG}
        initialReport={initialReport}
        weeklySchedule={weeklySchedule}
      />
    </section>
  );
}
