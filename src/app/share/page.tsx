import { ShareStudioClient } from "@/components/ShareStudioClient";
import { buildWeeklyEmailDigest, buildXThread } from "@/lib/export/digest";
import { listForecasts, summarizeScorecard } from "@/lib/forecasts/store";
import type { SpotlightsResult } from "@/lib/modules/spotlights";
import { readShortReport } from "@/lib/reports/cache";
import type { RotationResult } from "@/lib/rotation/build";
import { listDrafts } from "@/lib/writing/drafts";

export const dynamic = "force-dynamic";

export default async function SharePage() {
  const [rotation, spotlights, forecasts, drafts] = await Promise.all([
    readShortReport<RotationResult>("rotation-latest"),
    readShortReport<SpotlightsResult>("spotlights-latest"),
    listForecasts(),
    listDrafts(),
  ]);

  const summary = summarizeScorecard(forecasts);
  const weeklyNote = drafts.find((d) => d.kind === "weekly_note") ?? null;

  const tweetsDefault = buildXThread({ rotation, forecasts, summary, spotlights, includeHackathonTags: false });
  const tweetsTagged = buildXThread({ rotation, forecasts, summary, spotlights, includeHackathonTags: true });
  const emailDigest = buildWeeklyEmailDigest({ rotation, forecasts, summary, spotlights, weeklyNote });

  return (
    <section className="hero" style={{ paddingTop: 40 }}>
      <span className="pill pill-blue">Returning-User Hooks &amp; Share Studio</span>
      <h1 className="page-title">
        Share cards &amp; <em>Weekly Digest.</em>
      </h1>
      <p className="lead">
        Every card, X thread, and email digest is compiled strictly from verified computed figures, carries CoinGecko
        attribution and a &ldquo;Verified on Solana&rdquo; stamp, and requires human publishing.
      </p>

      <ShareStudioClient
        tweetsDefault={tweetsDefault}
        tweetsTagged={tweetsTagged}
        emailDigest={emailDigest}
        forecasts={forecasts}
      />
    </section>
  );
}
