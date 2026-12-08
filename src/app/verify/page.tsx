import { VerifyClient } from "@/components/VerifyClient";
import { listForecasts } from "@/lib/forecasts/store";

export const dynamic = "force-dynamic";

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const forecasts = await listForecasts();

  return (
    <section className="hero" style={{ paddingTop: 40 }}>
      <span className="pill pill-blue">Solana Memo Proof</span>
      <h1 className="page-title">
        Verify any <em>Wissen stamp.</em>
      </h1>
      <p className="lead">
        Don&apos;t trust our scorecard—check the chain. Wissen hashes every forecast into deterministic canonical JSON
        and posts the SHA-256 digest with the Solana Memo program. Edit a single character in manual mode to watch
        tamper detection reject it.
      </p>

      <VerifyClient forecasts={forecasts} initialForecastId={params.id} />
    </section>
  );
}
