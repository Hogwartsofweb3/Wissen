import { SolanaLogo } from "@/components/BrandLogos";
import { ThesisClient } from "@/components/ThesisClient";
import { buildInvestmentThesis, THESIS_CATALOG } from "@/lib/thesis/build";

export const dynamic = "force-dynamic";

export default async function ThesisPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const targetId = params.id || "collector-crypt";

  let initialReport = null;
  if (process.env.COINGECKO_API_KEY?.trim()) {
    try {
      initialReport = await buildInvestmentThesis(targetId);
    } catch {
      initialReport = null;
    }
  }

  return (
    <section className="hero" style={{ paddingTop: 32, display: "grid", gap: 24 }}>
      <div>
        <span className="pill pill-blue" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <SolanaLogo size={13} />
          <span>5-Pillar Fundamental Framework</span>
        </span>
        <h1 className="page-title">
          Investment <em>Thesis Builder.</em>
        </h1>
        <p className="lead">
          Never judge a coin or tokenized stock by a single metric. Wissen checks 5 real-world pillars: fresh cash
          entering Solana, parked liquidity vs real trading volume, protocol revenue and Price-to-Sales ratio,
          multi-month strength vs SOL, and token unlock safety risks.
        </p>
      </div>

      <ThesisClient catalog={THESIS_CATALOG} initialReport={initialReport} />
    </section>
  );
}
