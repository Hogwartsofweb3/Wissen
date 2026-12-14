import { SolanaLogo } from "@/components/BrandLogos";
import { VerifyClient } from "@/components/VerifyClient";
import { listForecasts } from "@/lib/forecasts/store";
import { resolveWeeklyFeaturedPick } from "@/lib/thesis/schedule";

export const dynamic = "force-dynamic";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const [forecasts, weeklyPick] = await Promise.all([listForecasts(), resolveWeeklyFeaturedPick()]);

  return (
    <section className="hero" style={{ paddingTop: 32 }}>
      <span className="pill pill-blue" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <SolanaLogo size={13} />
        <span>Verify &amp; Share</span>
      </span>
      <h1 className="page-title">
        Check the proof, then <em>share it.</em>
      </h1>
      <p className="lead">
        Never take a crypto call on faith. Pick any Wissen call below to check its numbers against live CoinGecko news
        and verify its permanent Solana Mainnet stamp. Once verified, share it straight to X, WhatsApp, or Instagram.
      </p>

      <VerifyClient forecasts={forecasts} initialForecastId={params.id} weeklyPick={weeklyPick} />
    </section>
  );
}
