"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LiveRefreshButton({
  endpoint,
  label = "Load Live CoinGecko Data",
}: {
  endpoint: string;
  label?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(endpoint);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Request failed (HTTP ${res.status})`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load live data");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleClick} disabled={loading}>
          {loading ? "Loading live CoinGecko data…" : label}
        </button>
      </div>
      {error && (
        <div className="code-box" role="alert">
          <strong>Live data note:</strong> {error}
        </div>
      )}
    </div>
  );
}
