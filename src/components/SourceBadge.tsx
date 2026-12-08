"use client";

import { useState } from "react";
import type { SourceRef } from "@/lib/forecasts/schema";

export function SourceDrilldown({
  label = "Inspect data source",
  sources,
  note,
}: {
  label?: string;
  sources: SourceRef[];
  note?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" className="source-trigger" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>{open ? "▾" : "▸"}</span>
        <span>{label}</span>
        <span className="tabular">({sources.length})</span>
      </button>

      {open && (
        <div className="source-panel">
          {note && <p style={{ margin: "0 0 8px", color: "var(--navy)", fontWeight: 600 }}>{note}</p>}
          <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
            {sources.map((s, i) => (
              <li key={`${s.endpoint}-${i}`}>
                <span className="mono" style={{ fontWeight: 600 }}>
                  {s.endpoint}
                </span>{" "}
                <span className="muted tabular">· {new Date(s.fetchedAt).toUTCString()}</span>
              </li>
            ))}
          </ul>
          <p className="muted" style={{ margin: "8px 0 0", fontSize: "0.75rem" }}>
            Data by{" "}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              CoinGecko API
            </a>
            . Computed in code, never invented by AI.
          </p>
        </div>
      )}
    </div>
  );
}
