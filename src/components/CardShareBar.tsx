"use client";

import { toBlob } from "html-to-image";
import { useState, type RefObject } from "react";
import { WhatsAppLogo, XLogo } from "./BrandLogos";

function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Universal image-card exporter & social share bar.
 *
 * - On Laptop / Desktop: copies the 2x PNG card to clipboard (never opens the
 *   Windows share popup), opens X directly, and displays a bold paste banner.
 * - On Android / iPhone: uses the native mobile share sheet with the PNG image
 *   attached directly when supported, or saves the PNG and opens X.
 */
export function CardShareBar({
  targetRef,
  filename,
  shareText,
  backgroundColor = "#F7F5EF",
  dark = false,
  showWhatsApp = true,
  xLabel = "Share Card on X",
  downloadLabel = "Download Card (PNG)",
}: {
  targetRef: RefObject<HTMLElement | null>;
  filename: string;
  shareText: string;
  backgroundColor?: string;
  dark?: boolean;
  showWhatsApp?: boolean;
  xLabel?: string;
  downloadLabel?: string;
}) {
  const [busy, setBusy] = useState<"download" | "x" | "wa" | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function renderPngBlob(): Promise<Blob | null> {
    const el = targetRef.current;
    if (!el) return null;

    // Temporarily hide share-ignored controls before measuring so the exported
    // PNG has exact natural height with zero ghost space or row collisions.
    const ignored = Array.from(el.querySelectorAll<HTMLElement>('[data-share-ignore="true"]'));
    const prevDisplays = ignored.map((node) => node.style.display);
    for (const node of ignored) node.style.display = "none";

    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return await toBlob(el, {
        pixelRatio: 2,
        backgroundColor,
        cacheBust: true,
        style: { transform: "none" },
      });
    } finally {
      ignored.forEach((node, i) => {
        node.style.display = prevDisplays[i];
      });
    }
  }

  function saveBlob(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.endsWith(".png") ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyBlobToClipboard(blob: Blob): Promise<boolean> {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        return true;
      }
    } catch {
      // Clipboard image write may be unavailable on some browsers
    }
    return false;
  }

  async function handleDownload() {
    setBusy("download");
    setStatus(null);
    try {
      const blob = await renderPngBlob();
      if (!blob) throw new Error("Card is not ready yet");
      saveBlob(blob);
      setStatus("Saved PNG card to your device.");
    } catch {
      setStatus("Could not export PNG. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function handleShareX() {
    setBusy("x");
    setStatus(null);
    const xIntentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
    try {
      const blob = await renderPngBlob();
      if (blob) {
        const cleanName = filename.endsWith(".png") ? filename : `${filename}.png`;

        // Android / iPhone ONLY: attach the real PNG image via native mobile share sheet
        if (isMobileDevice()) {
          const file = new File([blob], cleanName, { type: "image/png" });
          if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
              await navigator.share({ files: [file], text: shareText });
              setStatus("Shared card image via your phone share sheet.");
              return;
            } catch {
              // Fall back to saving PNG + opening X
            }
          }
          saveBlob(blob);
          setStatus("Card PNG saved to your phone! Attach it from Photos/Downloads in X.");
          window.open(xIntentUrl, "_blank", "noopener,noreferrer");
          return;
        }

        // Laptop / Desktop: copy PNG to clipboard + open X directly (never Windows Share popup)
        const copied = await copyBlobToClipboard(blob);
        if (copied) {
          setStatus("Card image copied! In the X tab that just opened, press Ctrl+V (or Cmd+V on Mac) to attach the card.");
        } else {
          saveBlob(blob);
          setStatus("Card PNG downloaded! Attach it in the X tab that just opened.");
        }
      }
      window.open(xIntentUrl, "_blank", "noopener,noreferrer");
    } catch {
      window.open(xIntentUrl, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(null);
    }
  }

  async function handleWhatsApp() {
    setBusy("wa");
    setStatus(null);
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    try {
      const blob = await renderPngBlob();
      if (blob) {
        const cleanName = filename.endsWith(".png") ? filename : `${filename}.png`;
        if (isMobileDevice()) {
          const file = new File([blob], cleanName, { type: "image/png" });
          if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
              await navigator.share({ files: [file], text: shareText });
              setStatus("Shared card image.");
              return;
            } catch {
              // fallback below
            }
          }
          saveBlob(blob);
          setStatus("Card PNG saved! Attach it in WhatsApp.");
          window.open(waUrl, "_blank", "noopener,noreferrer");
          return;
        }

        const copied = await copyBlobToClipboard(blob);
        if (copied) {
          setStatus("Card image copied! Press Ctrl+V in WhatsApp to attach it.");
        } else {
          saveBlob(blob);
          setStatus("Card PNG downloaded for WhatsApp.");
        }
      }
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } catch {
      window.open(waUrl, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(null);
    }
  }

  const subtleBtnStyle = dark
    ? { background: "rgba(255,255,255,0.12)", color: "#ffffff", borderColor: "rgba(255,255,255,0.35)" }
    : undefined;

  return (
    <div data-share-ignore="true" style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={busy !== null}
          onClick={handleShareX}
        >
          <XLogo size={13} />
          <span>{busy === "x" ? "Preparing card..." : xLabel}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm"
          style={subtleBtnStyle}
          disabled={busy !== null}
          onClick={handleDownload}
        >
          <span>{busy === "download" ? "Saving PNG..." : downloadLabel}</span>
        </button>

        {showWhatsApp && (
          <button
            type="button"
            className="btn btn-sm"
            style={subtleBtnStyle}
            disabled={busy !== null}
            onClick={handleWhatsApp}
          >
            <WhatsAppLogo size={13} />
            <span>{busy === "wa" ? "Preparing..." : "WhatsApp"}</span>
          </button>
        )}
      </div>

      {/* Always-visible clear instruction so laptop & phone users know what happens */}
      <div
        style={{
          fontSize: "0.78rem",
          lineHeight: 1.45,
          color: dark ? "#c9d9f7" : "var(--muted)",
        }}
      >
        <strong>How card sharing works:</strong> On laptop, clicking <strong>{xLabel}</strong> copies the card image
        automatically; just press <strong>Ctrl+V</strong> (or <strong>Cmd+V</strong>) when X opens. On Android or
        iPhone, pick X from your share sheet or attach the saved PNG.
      </div>

      {status && (
        <div
          role="status"
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            border: "1.75px solid var(--blue)",
            background: dark ? "rgba(29, 78, 216, 0.25)" : "var(--blue-tint)",
            color: dark ? "#ffffff" : "var(--navy)",
            fontSize: "0.88rem",
            fontWeight: 800,
            lineHeight: 1.4,
          }}
        >
          ✓ {status}
        </div>
      )}
    </div>
  );
}
