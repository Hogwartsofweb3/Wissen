import Link from "next/link";
import type { SectorRotation } from "@/lib/rotation/compute";

export function RotationTicker({
  sectors,
  generatedAt,
}: {
  sectors: SectorRotation[];
  generatedAt: string | null;
}) {
  if (!sectors.length) return null;

  return (
    <div
      style={{
        background: "var(--navy)",
        color: "var(--paper)",
        borderBottom: "1.75px solid var(--navy)",
        fontSize: "0.78rem",
        fontWeight: 700,
        letterSpacing: "0.02em",
      }}
      aria-label="Live Solana 7-day sector rotation ticker"
    >
      <div
        className="wrap"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          paddingTop: 7,
          paddingBottom: 7,
          overflowX: "auto",
          whiteSpace: "nowrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Link
            href="/issue"
            style={{
              color: "#9eb8ee",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              fontSize: "0.72rem",
              fontWeight: 800,
            }}
          >
            7D ROTATION DELTA
          </Link>
          {sectors.map((s) => {
            const pos = s.deltaPp >= 0;
            return (
              <span key={s.sector} className="tabular" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <span style={{ color: "#ffffff" }}>{s.sector}</span>
                <span
                  style={{
                    padding: "1px 7px",
                    borderRadius: 999,
                    background: pos ? "var(--blue)" : "rgba(255,255,255,0.12)",
                    color: "#ffffff",
                  }}
                >
                  {pos ? "▲ +" : "▼ "}
                  {s.deltaPp.toFixed(2)}pp
                </span>
                {s.thin && (
                  <span style={{ color: "#9eb8ee", fontSize: "0.7rem", fontWeight: 500 }}>(thin)</span>
                )}
              </span>
            );
          })}
        </div>

        {generatedAt && (
          <span className="tabular" style={{ color: "#9eb8ee", fontSize: "0.72rem", fontWeight: 500 }}>
            CoinGecko · {generatedAt.slice(0, 10)}
          </span>
        )}
      </div>
    </div>
  );
}
