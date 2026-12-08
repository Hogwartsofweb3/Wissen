"use client";

import { useState } from "react";
import type { DraftRecord } from "@/lib/writing/drafts";
import type { NumberCheckResult } from "@/lib/writing/numberCheck";
import { SourceDrilldown } from "./SourceBadge";

function ApprovalPill({ status }: { status: DraftRecord["status"] }) {
  if (status === "approved") {
    return (
      <span className="status-badge status-hit">
        <span>✓</span>
        <span>Approved for Publish</span>
      </span>
    );
  }
  if (status === "rejected_by_check") {
    return (
      <span className="status-badge status-miss">
        <span>✕</span>
        <span>Blocked by Number-Check</span>
      </span>
    );
  }
  if (status === "rejected_by_human") {
    return (
      <span className="status-badge status-miss">
        <span>✕</span>
        <span>Rejected by Editor</span>
      </span>
    );
  }
  return (
    <span className="status-badge status-open">
      <span>◷</span>
      <span>Pending Human Approval</span>
    </span>
  );
}

function DraftCard({
  draft,
  onUpdated,
}: {
  draft: DraftRecord;
  onUpdated: (d: DraftRecord) => void;
}) {
  const [note, setNote] = useState(draft.reviewerNote ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Interactive sandbox to demonstrate live number-check rejection (great for demo step 5!)
  const [testing, setTesting] = useState(false);
  const [sandboxText, setSandboxText] = useState(draft.body);
  const [sandboxCheck, setSandboxCheck] = useState<NumberCheckResult | null>(null);

  async function submitDecision(decision: "approve" | "reject") {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/drafts/${encodeURIComponent(draft.id)}/decision`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, note }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      onUpdated(json.draft);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save decision");
    } finally {
      setBusy(false);
    }
  }

  async function runLiveCheck() {
    const res = await fetch("/api/drafts/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: sandboxText, inputJson: draft.inputJson }),
    });
    const json = (await res.json()) as NumberCheckResult;
    setSandboxCheck(json);
  }

  const check = draft.numberCheck;

  return (
    <article className="card" style={{ display: "grid", gap: 16 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <ApprovalPill status={draft.status} />
          <span className="pill">{draft.kind.replace("_", " ")}</span>
          <span className="pill pill-blue">{draft.provider}</span>
          <span className="mono muted" style={{ fontSize: "0.78rem" }}>
            {draft.id}
          </span>
        </div>

        <span className={`pill ${check.passed ? "pill-blue" : "pill-navy"} tabular`}>
          {check.passed
            ? `Number-Check PASSED (${check.checkedCount}/${check.checkedCount} verified)`
            : `Number-Check REJECTED (${check.rejected.length} unverified)`}
        </span>
      </div>

      <div>
        <h2 style={{ margin: "0 0 6px", fontSize: "1.4rem", letterSpacing: "-0.02em" }}>{draft.title}</h2>
        <div className="muted" style={{ fontSize: "0.8rem" }}>
          Model: <span className="mono">{draft.model}</span> · Drafted {new Date(draft.createdAt).toUTCString()}
        </div>
      </div>

      {/* Draft prose */}
      <div
        style={{
          background: "var(--paper)",
          border: "1.5px solid var(--navy)",
          borderRadius: 12,
          padding: "16px 18px",
          whiteSpace: "pre-wrap",
          lineHeight: 1.65,
          fontSize: "0.96rem",
        }}
      >
        {draft.body}
      </div>

      {/* Number-check audit details */}
      <details>
        <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: "0.88rem" }}>
          Audit all {check.checkedCount} extracted figures against structured JSON
        </summary>
        <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
          {check.rejected.length > 0 && (
            <div className="card card-navy" style={{ padding: 14 }}>
              <strong>Rejected figures (not in structured JSON):</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {check.rejected.map((r, i) => (
                  <li key={`${r.raw}-${i}`}>
                    <span className="mono">{r.raw}</span> — &ldquo;{r.context}&rdquo;
                  </li>
                ))}
              </ul>
            </div>
          )}

          {check.complianceViolations.length > 0 && (
            <div className="card card-navy" style={{ padding: 14 }}>
              <strong>Compliance violations:</strong>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {check.complianceViolations.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="code-box">
            {check.verified.map((v, i) => (
              <div key={`${v.raw}-${i}`}>
                ✓ <strong>{v.raw}</strong> → <span className="muted">{v.matchedPath}</span> ({v.matchedValue})
              </div>
            ))}
          </div>
        </div>
      </details>

      {/* Live tamper / hallucination test for judges */}
      <div>
        <button type="button" className="btn btn-sm" onClick={() => setTesting((v) => !v)}>
          {testing ? "Hide live Number-Check test" : "Test Number-Check gate (edit a figure)"}
        </button>

        {testing && (
          <div className="card card-tint" style={{ marginTop: 12, display: "grid", gap: 10 }}>
            <div className="stat-label">
              Change any number below (or add &ldquo;buy now&rdquo;) to watch Rule 2 reject the draft live
            </div>
            <textarea
              className="textarea"
              value={sandboxText}
              onChange={(e) => setSandboxText(e.target.value)}
            />
            <div>
              <button type="button" className="btn btn-sm btn-primary" onClick={runLiveCheck}>
                Run Number-Check
              </button>
            </div>
            {sandboxCheck && (
              <div className="code-box">
                <strong>Result:</strong>{" "}
                {sandboxCheck.passed
                  ? `PASSED (${sandboxCheck.checkedCount} figures verified against JSON)`
                  : `REJECTED — ${sandboxCheck.rejected.map((r) => `"${r.raw}"`).join(", ")} ${sandboxCheck.complianceViolations.join(" ")}`}
              </div>
            )}
          </div>
        )}
      </div>

      <SourceDrilldown label="Inspect CoinGecko sources behind this draft" sources={draft.sources} />

      {/* Human approval controls (SPEC Rule 4) */}
      <div
        style={{
          paddingTop: 14,
          borderTop: "1.5px solid rgba(11, 31, 75, 0.16)",
          display: "grid",
          gap: 10,
        }}
      >
        <label htmlFor={`note-${draft.id}`} className="stat-label">
          Editorial review note (optional)
        </label>
        <input
          id={`note-${draft.id}`}
          className="input"
          placeholder="e.g. Numbers verified against rotation table, clear to publish."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={busy}
        />

        {err && <p style={{ margin: 0, fontWeight: 700, color: "var(--navy)" }}>{err}</p>}

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !check.passed || draft.status === "approved"}
            onClick={() => submitDecision("approve")}
            title={!check.passed ? "Blocked until Number-Check passes" : "Approve for publishing"}
          >
            {draft.status === "approved" ? "✓ Approved" : "Approve for Publish"}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || draft.status === "rejected_by_human"}
            onClick={() => submitDecision("reject")}
          >
            Reject Draft
          </button>
          {draft.reviewedAt && (
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              Last reviewed {new Date(draft.reviewedAt).toUTCString()}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export function ApprovalClient({
  initialDrafts,
  claudeConfigured,
}: {
  initialDrafts: DraftRecord[];
  claudeConfigured: boolean;
}) {
  const [drafts, setDrafts] = useState(initialDrafts);

  function handleUpdate(updated: DraftRecord) {
    setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  }

  return (
    <div style={{ display: "grid", gap: 20, marginTop: 24 }}>
      <div className="card card-tint" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <div className="stat-label">Publishing Safeguards (SPEC Rules 1, 2 &amp; 4)</div>
          <p style={{ margin: "4px 0 0", fontSize: "0.9rem" }}>
            Nothing is ever published automatically. Every draft must clear the hard Number-Check gate and receive a
            human editor&apos;s approval here.
          </p>
        </div>
        <span className={`pill ${claudeConfigured ? "pill-blue" : ""}`}>
          {claudeConfigured ? "Claude API connected" : "Set ANTHROPIC_API_KEY in .env for Claude"}
        </span>
      </div>

      {drafts.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "40px 24px" }}>
          <h3 style={{ margin: "0 0 8px" }}>No drafts awaiting review yet.</h3>
          <p className="muted" style={{ margin: 0 }}>
            Run <span className="mono">npm run draft:weekly</span> to draft a weekly rotation note through Claude + the
            Number-Check gate.
          </p>
        </div>
      ) : (
        drafts.map((d) => <DraftCard key={d.id} draft={d} onUpdated={handleUpdate} />)
      )}
    </div>
  );
}
