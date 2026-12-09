"use client";

import { toBlob } from "html-to-image";
import { useState, type RefObject } from "react";
import { WhatsAppLogo, XLogo } from "./BrandLogos";

/**
 * Universal image-card exporter & social share bar.
 *
 * Captures the exact live Wissen card or slide (`targetRef`) as a crisp 2x PNG
 * while hiding itself (`data-share-ignore="true"`) from the exported image.
 *
 * - "Download Card (PNG)": saves the PNG directly.
 * - "Share Card on X": copies the PNG image to clipboard (or uses native mobile
 *   image sharing) and opens X with a concrete caption so the user just hits
 *   Ctrl+V / Paste to attach the exact card image.
 * - "WhatsApp": shares the PNG via native mobile share or opens WhatsApp Web.
 */
export function CardShareBar({
  targetRef,
  filename,
  shareText,
  backgroundColor = "#F7F5EF",
  dark = false,
  showWhatsApp = true,
}: {
  targetRef: RefObject<HTMLElement | null>;
  filename: string;
  shareText: string;
  backgroundColor?: string;
  dark?: boolean;
  showWhatsApp?: boolean;
}) {
  const [busy, setBusy] = useState<"download" | "x" | "wa" | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function renderPngBlob(): Promise<Blob | null> {
    const el = targetRef.current;
    if (!el) return null;
    return toBlob(el, {
      pixelRatio: 2,
      backgroundColor,
      cacheBust: true,
      filter: (node) => {
        if (node instanceof HTMLElement && node.dataset?.shareIgnore === "true") {
          return false;
        }
        return true;
      },
    });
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
      setStatus("Saved PNG card.");
    } catch {
      setStatus("Could not export PNG. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function handleShareX() {
    setBusy("x");
    setStatus(null);
    try {
      const blob = await renderPngBlob();
      if (blob) {
        const file = new File([blob], filename.endsWith(".png") ? filename : `${filename}.png`, {
          type: "image/png",
        });

        // Mobile / supported OS native share with the actual PNG image attached
        if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], text: shareText });
            setStatus("Shared card image.");
            return;
          } catch {
            // User cancelled native share or fallback to desktop flow
          }
        }

        // Desktop: copy PNG image to clipboard (or save PNG) + open X composer
        const copied = await copyBlobToClipboard(blob);
        if (!copied) {
          saveBlob(blob);
          setStatus("PNG downloaded. Attach it in X!");
        } else {
          setStatus("Card image copied! Press Ctrl+V in X to paste the card.");
        }
      }
      window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(null);
    }
  }

  async function handleWhatsApp() {
    setBusy("wa");
    setStatus(null);
    try {
      const blob = await renderPngBlob();
      if (blob) {
        const file = new File([blob], filename.endsWith(".png") ? filename : `${filename}.png`, {
          type: "image/png",
        });
        if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], text: shareText });
            setStatus("Shared card image.");
            return;
          } catch {
            // fallback below
          }
        }
        const copied = await copyBlobToClipboard(blob);
        if (copied) {
          setStatus("Card image copied! Paste it in WhatsApp.");
        } else {
          saveBlob(blob);
          setStatus("PNG downloaded for WhatsApp.");
        }
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
    } finally {
      setBusy(null);
    }
  }

  const subtleBtnStyle = dark
    ? { background: "rgba(255,255,255,0.12)", color: "#ffffff", borderColor: "rgba(255,255,255,0.35)" }
    : undefined;

  return (
    <div data-share-ignore="true" style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={busy !== null}
          onClick={handleShareX}
          title="Copies this card as a PNG image and opens X so you can paste it directly"
        >
          <XLogo size={13} />
          <span>{busy === "x" ? "Preparing card..." : "Share Card on X"}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm"
          style={subtleBtnStyle}
          disabled={busy !== null}
          onClick={handleDownload}
        >
          <span>{busy === "download" ? "Saving PNG..." : "Download Card (PNG)"}</span>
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
      {status && (
        <div
          style={{
            fontSize: "0.78rem",
            fontWeight: 700,
            color: dark ? "#9eb8ee" : "var(--blue)",
          }}
          role="status"
        >
          {status}
        </div>
      )}
    </div>
  );
}
