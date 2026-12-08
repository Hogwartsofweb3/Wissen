import { ApprovalClient } from "@/components/ApprovalClient";
import { listDrafts } from "@/lib/writing/drafts";

export const dynamic = "force-dynamic";

export default async function ApprovalPage() {
  const drafts = await listDrafts();
  const claudeConfigured = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

  return (
    <section className="hero" style={{ paddingTop: 40 }}>
      <span className="pill pill-blue">Human-in-the-Loop Gate</span>
      <h1 className="page-title">
        Editorial <em>Approval Queue.</em>
      </h1>
      <p className="lead">
        Claude writes prose strictly from Wissen&apos;s computed JSON. Before a human can approve any piece, the
        Number-Check script audits every single figure against the source JSON and blocks any mismatch.
      </p>

      <ApprovalClient initialDrafts={drafts} claudeConfigured={claudeConfigured} />
    </section>
  );
}
