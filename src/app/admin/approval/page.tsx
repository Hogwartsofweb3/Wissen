import { ApprovalClient } from "@/components/ApprovalClient";
import { listDrafts } from "@/lib/writing/drafts";

export const dynamic = "force-dynamic";

export default async function AdminApprovalPage() {
  const drafts = await listDrafts();
  const claudeConfigured = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

  return (
    <section className="hero" style={{ paddingTop: 40 }}>
      <span className="pill pill-navy">Admin Only · Editorial Gate</span>
      <h1 className="page-title">
        Editorial <em>Approval Queue.</em>
      </h1>
      <p className="lead">
        Internal review queue for Wissen editors. Every AI draft must pass the automatic Number Check before it can be
        approved. Public visitors do not see this page.
      </p>

      <ApprovalClient initialDrafts={drafts} claudeConfigured={claudeConfigured} />
    </section>
  );
}
