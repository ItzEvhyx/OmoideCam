"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const QR_SIZE = 140;

// ── Canvas compositor ─────────────────────────────────────────────────────────
// Replicates the exact layout of the preview strip in customize_window_component:
// - White strip background with padding on all sides
// - Photos at 3:2 aspect ratio with small gaps between them
// - Thick bottom footer with centered text
// - Optional background image tiled/covered behind everything
async function compositeStrip({
  photos,        // array of src URLs
  cols,
  bgSrc,         // background image src or null
  footerText,    // e.g. "OmoideCam"
  cssFilter,     // CSS filter string applied to photos
}) {
  // ── Dimensions — scale up the preview proportions for a high-res output ──
  const SCALE     = 4;           // 4× the preview width for crisp output
  const STRIP_PX  = 185 * SCALE; // matches clamp max of preview strip width
  const PAD       = 7  * SCALE;  // matches clamp max of strip padding
  const GAP       = 4  * SCALE;  // matches clamp max of grid gap
  const FOOTER_H  = 26 * SCALE;  // thick polaroid bottom (matches clamp max of footer padding sum)

  const rows      = Math.ceil(photos.length / cols);

  // Each slot width = (total - padding both sides - gaps between cols) / cols
  const slotW     = (STRIP_PX - PAD * 2 - GAP * (cols - 1)) / cols;
  const slotH     = slotW * (2 / 3);  // 3:2 aspect ratio — width:height = 3:2 so height = width * 2/3

  const canvasW   = STRIP_PX;
  const canvasH   = PAD + rows * slotH + (rows - 1) * GAP + FOOTER_H * 2 + PAD;

  const canvas    = document.createElement("canvas");
  canvas.width    = canvasW;
  canvas.height   = canvasH;
  const ctx       = canvas.getContext("2d");

  // ── Background ──────────────────────────────────────────────────────────────
  if (bgSrc) {
    await new Promise((res) => {
      const bg       = new Image();
      bg.crossOrigin = "anonymous";
      bg.onload      = () => { ctx.drawImage(bg, 0, 0, canvasW, canvasH); res(); };
      bg.onerror     = res;
      bg.src         = bgSrc;
    });
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // ── Photos ──────────────────────────────────────────────────────────────────
  await Promise.all(
    photos.map((src, i) => new Promise((res) => {
      if (!src) { res(); return; }
      const col  = i % cols;
      const row  = Math.floor(i / cols);
      const x    = PAD + col * (slotW + GAP);
      const y    = PAD + row * (slotH + GAP);
      const img  = new Image();
      // Only set crossOrigin for remote URLs — data URLs don't need it
      // and setting it on data URLs causes a canvas taint error
      if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
      img.onload = () => {
        if (cssFilter) {
          const tmp   = document.createElement("canvas");
          tmp.width   = slotW;
          tmp.height  = slotH;
          const tctx  = tmp.getContext("2d");
          tctx.filter = cssFilter;
          // Cover crop: same as object-fit: cover
          const imgRatio   = img.naturalWidth / img.naturalHeight;
          const slotRatio  = slotW / slotH;
          let sw, sh, sx, sy;
          if (imgRatio > slotRatio) {
            sh = img.naturalHeight; sw = sh * slotRatio;
            sy = 0; sx = (img.naturalWidth - sw) / 2;
          } else {
            sw = img.naturalWidth; sh = sw / slotRatio;
            sx = 0; sy = (img.naturalHeight - sh) / 2;
          }
          tctx.drawImage(img, sx, sy, sw, sh, 0, 0, slotW, slotH);
          ctx.drawImage(tmp, x, y, slotW, slotH);
        } else {
          const imgRatio   = img.naturalWidth / img.naturalHeight;
          const slotRatio  = slotW / slotH;
          let sw, sh, sx, sy;
          if (imgRatio > slotRatio) {
            sh = img.naturalHeight; sw = sh * slotRatio;
            sy = 0; sx = (img.naturalWidth - sw) / 2;
          } else {
            sw = img.naturalWidth; sh = sw / slotRatio;
            sx = 0; sy = (img.naturalHeight - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, x, y, slotW, slotH);
        }
        res();
      };
      img.onerror = res;
      img.src = src;
    }))
  );

  // ── Footer text ─────────────────────────────────────────────────────────────
  const footerCenterY = canvasH - FOOTER_H;
  const fontSize      = 11 * SCALE;
  ctx.font            = `${fontSize}px 'Press Start 2P', monospace`;
  ctx.fillStyle       = "#8198ed";
  ctx.textAlign       = "center";
  ctx.textBaseline    = "middle";
  ctx.fillText(footerText ?? "OmoideCam", canvasW / 2, footerCenterY);

  return new Promise((res) => canvas.toBlob(res, "image/png"));
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function DownloadComponents({
  cloudinaryPhotos,   // [{ publicId, secureUrl }]
  rawPhotos,          // raw data URLs from sessionStorage (for canvas composite)
  selectedFilter,     // Cloudinary filter string e.g. "e_art:aurora"
  cssFilter,          // CSS filter string for canvas composite
  bgSrc,              // active background image src
  footerText,         // strip footer label
  cols,               // layout columns
  disabled,
}) {
  const [qrUrl,     setQrUrl]     = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [dlLoading, setDlLoading] = useState(false);
  const [expiresAt, setExpiresAt] = useState(null);
  const [timeLeft,  setTimeLeft]  = useState(null);
  const [error,     setError]     = useState(null);
  const qrCanvasRef               = useRef(null);
  const timerRef                  = useRef(null);

  // Countdown ticker
  useEffect(() => {
    if (!expiresAt) return;
    function tick() {
      const secs = Math.max(0, expiresAt - Math.floor(Date.now() / 1000));
      setTimeLeft(secs);
      if (secs === 0) {
        setQrUrl(null);
        setExpiresAt(null);
        clearInterval(timerRef.current);
      }
    }
    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => clearInterval(timerRef.current);
  }, [expiresAt]);

  // ── Direct PNG download ────────────────────────────────────────────────────
  async function handleDownload() {
    if (disabled || !rawPhotos?.length) return;
    setDlLoading(true);
    setError(null);
    try {
      const blob = await compositeStrip({
        photos:     rawPhotos,
        cols:       cols ?? 1,
        bgSrc:      bgSrc ?? null,
        footerText: footerText ?? "OmoideCam",
        cssFilter:  cssFilter ?? "",
      });
      const url = URL.createObjectURL(blob);
      const a   = document.createElement("a");
      a.href    = url;
      a.download = "omoidecam_strip.png";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Download failed: " + err.message);
    } finally {
      setDlLoading(false);
    }
  }

  // ── QR code generation ─────────────────────────────────────────────────────
  async function handleGenerateQR() {
    if (!cloudinaryPhotos?.length || qrLoading) return;
    setQrLoading(true);
    setError(null);
    setQrUrl(null);

    try {
      const res = await fetch("/api/generate-download-token", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          publicIds:  cloudinaryPhotos.map((p) => p.publicId),
          filter:     selectedFilter ?? null,
          cols:       cols ?? 1,
          footerText: footerText ?? "OmoideCam",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to generate token");

      // Short token URL — stays tiny so QR is low-density and easy to scan
      const qrTarget = `${window.location.origin}/download?token=${data.tokenId}`;

      const container = qrCanvasRef.current;
      container.innerHTML = "";

      // eslint-disable-next-line no-undef
      new QRCode(container, {
        text:         qrTarget,
        width:        QR_SIZE,
        height:       QR_SIZE,
        colorDark:    "#000000",   // pure black on white = maximum contrast for scanning
        colorLight:   "#ffffff",
        correctLevel: QRCode.CorrectLevel.L, // Low correction = less dense = easier to scan
      });

      setTimeout(() => {
        const el = container.querySelector("img") ?? container.querySelector("canvas");
        if (el) setQrUrl(el.src ?? el.toDataURL());
        setExpiresAt(data.expiresAt);
        setQrLoading(false);
      }, 80);

    } catch (err) {
      setError(err.message);
      setQrLoading(false);
    }
  }

  function formatTime(secs) {
    const m = String(Math.floor(secs / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  const isReady = !disabled && (rawPhotos?.length > 0 || cloudinaryPhotos?.length > 0);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

        .dc-root {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 100%;
          gap: clamp(8px, 1.2vw, 14px);
          font-family: 'Press Start 2P', monospace;
        }

        .dc-actions {
          display: flex;
          flex-direction: row;
          align-items: stretch;
          gap: clamp(6px, 1vw, 10px);
          width: 100%;
        }

        .dc-download-portal {
          flex: 1;
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%, 100% 6px,
            100% calc(100% - 6px), calc(100% - 6px) 100%,
            6px 100%, 0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          display: block;
        }

        @keyframes dcBtnPop {
          0%   { transform: scale(1); }
          40%  { transform: scale(0.88); }
          70%  { transform: scale(1.1); }
          100% { transform: scale(1); }
        }

        .dc-download-portal:active { animation: dcBtnPop 0.22s ease-out forwards; }

        .dc-download-btn {
          width: 100%;
          background: #8198ed;
          border: none;
          cursor: pointer;
          padding: clamp(10px, 1.4vw, 16px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.6rem, 1.5vw, 1rem);
          color: #ffffff;
          letter-spacing: 2px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%, 100% 5px,
            100% calc(100% - 5px), calc(100% - 5px) 100%,
            5px 100%, 0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 4px 4px 0px #5b6fbc, 8px 8px 0px rgba(91,111,188,0.25);
          transition: background 0.08s, transform 0.08s, box-shadow 0.08s;
          text-align: center;
          white-space: nowrap;
        }

        .dc-download-btn:hover:not(:disabled) {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow: 5px 5px 0px #5b6fbc;
        }

        .dc-download-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
          box-shadow: 2px 2px 0px #5b6fbc;
        }

        .dc-qr-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%, 100% 6px,
            100% calc(100% - 6px), calc(100% - 6px) 100%,
            6px 100%, 0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          display: block;
          flex-shrink: 0;
        }

        .dc-qr-portal:active { animation: dcBtnPop 0.22s ease-out forwards; }

        .dc-qr-btn {
          background: #a8b8ed;
          border: none;
          cursor: pointer;
          padding: clamp(10px, 1.4vw, 16px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.55rem, 1.3vw, 0.9rem);
          color: #ffffff;
          letter-spacing: 1px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%, 100% 5px,
            100% calc(100% - 5px), calc(100% - 5px) 100%,
            5px 100%, 0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 3px 3px 0px #7088bc;
          transition: background 0.08s, transform 0.08s, box-shadow 0.08s;
          white-space: nowrap;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .dc-qr-btn:hover:not(:disabled) {
          background: #8fa8e0;
          transform: translate(-1px, -1px);
          box-shadow: 4px 4px 0px #7088bc;
        }

        .dc-qr-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .dc-error {
          font-size: clamp(0.22rem, 0.6vw, 0.38rem);
          color: #ed8181;
          text-align: center;
          letter-spacing: 0.5px;
          line-height: 1.8;
        }

        .dc-qr-hidden { display: none; }

        /* ── QR Modal ── */
        .dc-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(80, 100, 180, 0.45);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          animation: dcBackdropIn 0.2s ease both;
        }

        @keyframes dcBackdropIn {
          0%   { opacity: 0; }
          100% { opacity: 1; }
        }

        .dc-modal {
          background: #ffffff;
          border: 3px solid #8198ed;
          border-radius: 18px;
          box-shadow: 0 12px 48px rgba(91, 111, 188, 0.4),
                      0 4px 16px rgba(0,0,0,0.15);
          padding: clamp(24px, 4vw, 40px);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(16px, 2.5vw, 24px);
          position: relative;
          width: min(90vw, 420px);
          animation: dcModalIn 0.28s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes dcModalIn {
          0%   { opacity: 0; transform: scale(0.88) translateY(16px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }

        /* X close button */
        .dc-modal-close {
          position: absolute;
          top: 12px;
          right: 12px;
          width: 36px;
          height: 36px;
          background: #f0f2ff;
          border: 2px solid #b3c1ff;
          border-radius: 8px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Press Start 2P', monospace;
          font-size: 0.55rem;
          color: #8198ed;
          transition: background 0.1s, border-color 0.1s, transform 0.1s;
          line-height: 1;
        }

        .dc-modal-close:hover {
          background: #ffe8e8;
          border-color: #ed9898;
          color: #ed7070;
          transform: scale(1.1);
        }

        .dc-modal-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.55rem, 1.8vw, 0.85rem);
          color: #5b7fcb;
          letter-spacing: 2px;
          text-align: center;
          text-shadow: 0 2px 0px #c4d0f8;
          margin: 0;
          /* Leave room for X button */
          padding-right: 32px;
        }

        /* Large QR image */
        .dc-modal-qr-wrap {
          background: #ffffff;
          border: 3px solid #d4dcf7;
          border-radius: 12px;
          padding: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .dc-modal-qr-wrap img {
          display: block;
          /* Large enough to scan comfortably — 280px min */
          width: clamp(240px, 55vw, 300px);
          height: clamp(240px, 55vw, 300px);
          image-rendering: pixelated;
        }

        .dc-modal-hint {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.24rem, 0.8vw, 0.42rem);
          color: #8792c4;
          letter-spacing: 1px;
          text-align: center;
          line-height: 2;
          white-space: pre-line;
        }

        .dc-modal-timer {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.38rem, 1.1vw, 0.62rem);
          color: #8198ed;
          letter-spacing: 3px;
        }

        .dc-modal-timer--warning { color: #ed7070; }

        /* Spinner inside modal */
        .dc-modal-spinner {
          width: clamp(240px, 55vw, 300px);
          height: clamp(240px, 55vw, 300px);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .dc-modal-spinner-ring {
          width: 48px; height: 48px;
          border: 4px solid #d4dcf7;
          border-top-color: #8198ed;
          border-radius: 50%;
          animation: dcSpin 0.7s linear infinite;
        }

        @keyframes dcSpin { to { transform: rotate(360deg); } }
      `}</style>

      {/* Hidden div QRCode.js renders into */}
      <div ref={qrCanvasRef} className="dc-qr-hidden" />

      <div className="dc-root">
        <div className="dc-actions">

          {/* Download PNG directly */}
          <div className="dc-download-portal">
            <button
              className="dc-download-btn"
              disabled={!isReady || dlLoading}
              onClick={handleDownload}
            >
              {dlLoading ? "..." : "Download"}
            </button>
          </div>

          {/* Generate QR — opens modal */}
          <div className="dc-qr-portal">
            <button
              className="dc-qr-btn"
              disabled={!isReady || qrLoading || !cloudinaryPhotos?.length}
              onClick={handleGenerateQR}
              title="Scan QR on your phone to download"
            >
              {qrLoading ? "..." : "QR"}
            </button>
          </div>
        </div>

        {error && <span className="dc-error">{error}</span>}
      </div>

      {/* ── QR Modal — portalled to document.body to escape sticky stacking contexts ── */}
      {(qrLoading || qrUrl) && typeof document !== "undefined" && createPortal(
        <div
          className="dc-modal-backdrop"
          onClick={(e) => { if (e.target === e.currentTarget) { setQrUrl(null); setQrLoading(false); } }}
        >
          <div className="dc-modal">

            {/* X close button */}
            <button
              className="dc-modal-close"
              onClick={() => { setQrUrl(null); setQrLoading(false); }}
              aria-label="Close"
            >
              ✕
            </button>

            <p className="dc-modal-title">Scan to Download</p>

            {qrLoading && (
              <div className="dc-modal-spinner">
                <div className="dc-modal-spinner-ring" />
              </div>
            )}

            {!qrLoading && qrUrl && (
              <>
                <div className="dc-modal-qr-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={qrUrl} alt="QR code for download" />
                </div>

                <span className={`dc-modal-timer${timeLeft !== null && timeLeft < 60 ? " dc-modal-timer--warning" : ""}`}>
                  Expires in {timeLeft !== null ? formatTime(timeLeft) : "--:--"}
                </span>

                <span className="dc-modal-hint">
                  {"Open your phone camera and point\nit at the QR code to download\nyour photo strip as a PNG."}
                </span>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}