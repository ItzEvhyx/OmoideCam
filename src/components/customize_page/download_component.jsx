"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { compositeStrip, triggerBlobDownload } from "@/lib/strip_compositor";
import { hostStripForQR } from "@/lib/p2p_share";
import { clearCurrentStripSession } from "@/lib/session_storage";

const QR_TTL_SECONDS = 600; // 10 minutes

export default function DownloadComponents({
  rawPhotos,
  filterId,
  filterAdjustments,
  bgSrc,
  footerText,
  footerColor,
  translationId,
  cols,
  placedStickers,
  disabled,
}) {
  const router = useRouter();

  const [qrUrl, setQrUrl] = useState(null);
  const [shareUrl, setShareUrl] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrStatus, setQrStatus] = useState("waiting"); // waiting | connected | sending | sent | relay-error
  const [qrProgress, setQrProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [dlLoading, setDlLoading] = useState(false);
  const [expiresAt, setExpiresAt] = useState(null);
  const [timeLeft, setTimeLeft] = useState(null);
  const [error, setError] = useState(null);
  const [retakePrompt, setRetakePrompt] = useState(null); // null | "download" | "qr"

  const hostRef = useRef(null);
  const timerRef = useRef(null);
  const qrSentRef = useRef(false);
  const retakeTimerRef = useRef(null);

  const closeQrModal = useCallback((promptIfSent = false) => {
    const wasSent = qrSentRef.current;
    qrSentRef.current = false;
    if (hostRef.current) {
      hostRef.current.close();
      hostRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setQrUrl(null);
    setShareUrl(null);
    setQrLoading(false);
    setQrStatus("waiting");
    setQrProgress(0);
    setExpiresAt(null);
    setTimeLeft(null);
    setCopied(false);

    if (promptIfSent && wasSent) {
      setRetakePrompt("qr");
    }
  }, []);

  // Clean up P2P room & timers on unmount
  useEffect(() => {
    return () => {
      if (hostRef.current) {
        hostRef.current.close();
        hostRef.current = null;
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (retakeTimerRef.current) {
        clearTimeout(retakeTimerRef.current);
      }
    };
  }, []);

  // Countdown timer for QR modal
  useEffect(() => {
    if (!expiresAt) return;
    function tick() {
      const secs = Math.max(0, expiresAt - Math.floor(Date.now() / 1000));
      setTimeLeft(secs);
      if (secs === 0) {
        closeQrModal();
      }
    }
    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [expiresAt, closeQrModal]);

  async function handleDownload() {
    if (disabled || !rawPhotos?.length || dlLoading) return;
    setDlLoading(true);
    setError(null);
    try {
      const blob = await compositeStrip({
        photos: rawPhotos,
        cols: cols ?? 1,
        bgSrc: bgSrc ?? null,
        footerText: footerText ?? "OmoideCam",
        footerColor: footerColor ?? "#8198ed",
        translationId: translationId ?? "en",
        filterId: filterId ?? "none",
        filterAdjustments: filterAdjustments ?? null,
        placedStickers: placedStickers ?? [],
      });
      triggerBlobDownload(blob, "omoidecam_strip.png");
      if (retakeTimerRef.current) clearTimeout(retakeTimerRef.current);
      retakeTimerRef.current = setTimeout(() => {
        setRetakePrompt("download");
      }, 1100);
    } catch (err) {
      setError("Download failed: " + (err?.message || "Unknown error"));
    } finally {
      setDlLoading(false);
    }
  }

  async function handleGenerateQR() {
    if (disabled || !rawPhotos?.length || qrLoading) return;

    // Close any previous P2P host before creating a fresh one
    closeQrModal();
    setQrLoading(true);
    setError(null);

    try {
      const blob = await compositeStrip({
        photos: rawPhotos,
        cols: cols ?? 1,
        bgSrc: bgSrc ?? null,
        footerText: footerText ?? "OmoideCam",
        footerColor: footerColor ?? "#8198ed",
        translationId: translationId ?? "en",
        filterId: filterId ?? "none",
        filterAdjustments: filterAdjustments ?? null,
        placedStickers: placedStickers ?? [],
      });

      const host = await hostStripForQR(blob, {
        onStatus: (status) => setQrStatus(status),
        onProgress: (pct) => setQrProgress(pct),
        onTransferComplete: () => {
          qrSentRef.current = true;
        },
      });

      hostRef.current = host;

      const qrDataUrl = await QRCode.toDataURL(host.shareUrl, {
        width: 320,
        margin: 4,
        errorCorrectionLevel: "M",
        color: {
          dark: "#000000",
          light: "#ffffff",
        },
      });

      setShareUrl(host.shareUrl);
      setQrUrl(qrDataUrl);
      setExpiresAt(Math.floor(Date.now() / 1000) + QR_TTL_SECONDS);
    } catch (err) {
      closeQrModal();
      setError("QR failed: " + (err?.message || "Could not create QR code"));
    } finally {
      setQrLoading(false);
    }
  }

  async function handleCopyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy
      const input = document.createElement("input");
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleConfirmRetake() {
    closeQrModal(false);
    setRetakePrompt(null);
    await clearCurrentStripSession();
    let modeParam = "";
    try {
      const savedMode = sessionStorage.getItem("omoidecam_last_mode");
      if (savedMode === "camera" || savedMode === "upload") {
        modeParam = `&mode=${savedMode}`;
      }
    } catch { /* ignore */ }
    router.push(`/selection?phase=layout${modeParam}`);
  }

  function formatTime(secs) {
    const m = String(Math.floor(secs / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1");

  const isReady = !disabled && rawPhotos?.length > 0;

  const statusText =
    qrStatus === "connecting"
      ? "Connecting to transfer relay..."
      : qrStatus === "connected"
      ? "Phone connected! Starting transfer..."
      : qrStatus === "sending"
      ? `Sending photo strip... ${qrProgress}%`
      : qrStatus === "sent"
      ? "Sent to phone! Open for more scans"
      : qrStatus === "relay-error"
      ? "Network issue — check connection"
      : "Ready — scan with your camera";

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
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.88rem;
          font-weight: 700;
          color: #d64545;
          text-align: center;
          line-height: 1.5;
        }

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
          padding: 16px;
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
          box-shadow: 0 12px 48px rgba(91, 111, 188, 0.4), 0 4px 16px rgba(0,0,0,0.15);
          padding: clamp(20px, 4vw, 34px);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(12px, 2vw, 18px);
          position: relative;
          width: min(92vw, 420px);
          max-height: 92dvh;
          overflow-y: auto;
          animation: dcModalIn 0.28s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes dcModalIn {
          0%   { opacity: 0; transform: scale(0.88) translateY(16px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }

        .dc-modal-close {
          position: absolute;
          top: 12px; right: 12px;
          width: 36px; height: 36px;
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
          padding-right: 32px;
        }

        .dc-modal-qr-wrap {
          background: #ffffff;
          border: 3px solid #d4dcf7;
          border-radius: 12px;
          padding: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .dc-modal-qr-wrap img {
          display: block;
          width: clamp(220px, 58vw, 280px);
          height: clamp(220px, 58vw, 280px);
          image-rendering: pixelated;
        }

        .dc-modal-status {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.92rem;
          font-weight: 700;
          color: #3d56b0;
          background: #eef2ff;
          border: 2px solid #c4d0f8;
          border-radius: 10px;
          padding: 9px 14px;
          text-align: center;
          line-height: 1.4;
        }

        .dc-modal-status--sent {
          color: #246b47;
          background: #ebfaf2;
          border-color: #9ae6b4;
        }

        .dc-modal-status--error {
          color: #c93b3b;
          background: #fff0f0;
          border-color: #f5b5b5;
        }

        .dc-modal-hint {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.9rem;
          font-weight: 600;
          color: #4c5d94;
          text-align: center;
          line-height: 1.5;
          white-space: pre-line;
        }

        .dc-modal-warn {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.84rem;
          font-weight: 600;
          color: #8a5c14;
          background: #fefcbf;
          border: 2px solid #f6e05e;
          border-radius: 10px;
          padding: 10px 12px;
          text-align: center;
          line-height: 1.45;
        }

        .dc-modal-footer-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          flex-wrap: wrap;
        }

        .dc-copy-btn {
          background: #dbe4ff;
          border: 2px solid #7c93e8;
          border-radius: 8px;
          padding: 8px 14px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.88rem;
          font-weight: 700;
          color: #3c54b0;
          cursor: pointer;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          transition: background 0.12s;
        }

        .dc-copy-btn:hover { background: #c7d5ff; }

        .dc-modal-timer {
          font-family: 'Press Start 2P', monospace;
          font-size: 0.72rem;
          color: #5b75e0;
          letter-spacing: 2px;
        }
        .dc-modal-timer--warning { color: #ed7070; }

        .dc-modal-spinner {
          width: clamp(220px, 58vw, 280px);
          height: clamp(220px, 58vw, 280px);
          display: flex; align-items: center; justify-content: center;
        }

        .dc-modal-spinner-ring {
          width: 48px; height: 48px;
          border: 4px solid #d4dcf7;
          border-top-color: #8198ed;
          border-radius: 50%;
          animation: dcSpin 0.7s linear infinite;
        }

        @keyframes dcSpin { to { transform: rotate(360deg); } }

        .dc-retake-modal {
          background: #ffffff;
          border: 3px solid #8198ed;
          border-radius: 18px;
          box-shadow: 0 14px 48px rgba(72, 92, 168, 0.4);
          padding: clamp(22px, 4vw, 32px);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          width: min(92vw, 410px);
          text-align: center;
          animation: dcModalIn 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
        }

        .dc-retake-badge {
          font-size: 2rem;
          line-height: 1;
        }

        .dc-retake-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.72rem, 1.8vw, 0.96rem);
          color: #4660b8;
          margin: 0;
          line-height: 1.5;
        }

        .dc-retake-desc {
          font-size: 0.96rem;
          font-weight: 600;
          color: #4a5b91;
          margin: 0;
          line-height: 1.55;
        }

        .dc-retake-actions {
          display: flex;
          flex-direction: row;
          gap: 10px;
          width: 100%;
          justify-content: center;
          flex-wrap: wrap;
          margin-top: 4px;
        }

        .dc-retake-btn-primary {
          flex: 1 1 160px;
          background: #6c84e8;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 12px 16px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.94rem;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 3px 0 #4f64bd;
          transition: background 0.12s, transform 0.08s;
        }

        .dc-retake-btn-primary:hover {
          background: #5b75e0;
          transform: translateY(-1px);
        }

        .dc-retake-btn-secondary {
          flex: 1 1 130px;
          background: #e6ecff;
          color: #3f55a8;
          border: 2px solid #b3c1ff;
          border-radius: 10px;
          padding: 12px 16px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.92rem;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.12s;
        }

        .dc-retake-btn-secondary:hover {
          background: #d7e2ff;
        }
      `}</style>

      <div className="dc-root">
        <div className="dc-actions">
          <div className="dc-download-portal">
            <button
              className="dc-download-btn"
              disabled={!isReady || dlLoading}
              onClick={handleDownload}
            >
              {dlLoading ? "..." : "Download"}
            </button>
          </div>

          <div className="dc-qr-portal">
            <button
              className="dc-qr-btn"
              disabled={!isReady || qrLoading}
              onClick={handleGenerateQR}
              title="Scan QR on your phone to download"
            >
              {qrLoading ? "..." : "QR"}
            </button>
          </div>
        </div>

        {error && <span className="dc-error">{error}</span>}
      </div>

      {(qrLoading || qrUrl) && typeof document !== "undefined" && createPortal(
        <div
          className="dc-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeQrModal(true);
          }}
        >
          <div className="dc-modal" role="dialog" aria-modal="true" aria-label="Scan to Download">
            <button
              className="dc-modal-close"
              onClick={() => closeQrModal(true)}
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

                <div
                  className={`dc-modal-status${
                    qrStatus === "sent"
                      ? " dc-modal-status--sent"
                      : qrStatus === "relay-error"
                      ? " dc-modal-status--error"
                      : ""
                  }`}
                >
                  {statusText}
                </div>

                <div className="dc-modal-footer-row">
                  <span
                    className={`dc-modal-timer${
                      timeLeft !== null && timeLeft < 60 ? " dc-modal-timer--warning" : ""
                    }`}
                  >
                    {timeLeft !== null ? formatTime(timeLeft) : "--:--"}
                  </span>

                  <button className="dc-copy-btn" onClick={handleCopyLink}>
                    {copied ? "Copied!" : "Copy Link"}
                  </button>

                  {shareUrl && (
                    <a
                      href={shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dc-copy-btn"
                    >
                      Open Link
                    </a>
                  )}
                </div>

                {qrStatus === "sent" && (
                  <button
                    type="button"
                    className="dc-retake-btn-primary"
                    style={{ width: "100%", flex: "none" }}
                    onClick={() => closeQrModal(true)}
                  >
                    Done! Make Another Strip ›
                  </button>
                )}

                <span className="dc-modal-hint">
                  {"Keep this popup open while scanning!\nPhotos transfer directly to your phone\nwith no server upload."}
                </span>

                {isLocalhost && (
                  <span className="dc-modal-warn">
                    Localhost link: phones can only scan this once deployed or via your LAN IP. You can test using Copy Link in another tab!
                  </span>
                )}
              </>
            )}
          </div>
        </div>,
        document.body
      )}

      {retakePrompt && typeof document !== "undefined" && createPortal(
        <div
          className="dc-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRetakePrompt(null);
          }}
        >
          <div className="dc-retake-modal" role="dialog" aria-modal="true" aria-label="Retake photo strip prompt">
            <div className="dc-retake-badge">✦</div>
            <h3 className="dc-retake-title">
              {retakePrompt === "qr" ? "Sent to Your Phone!" : "Photo Strip Saved!"}
            </h3>
            <p className="dc-retake-desc">
              All done with this strip? Would you like to retake and choose a new photo strip layout?
            </p>
            <div className="dc-retake-actions">
              <button
                type="button"
                className="dc-retake-btn-secondary"
                onClick={() => setRetakePrompt(null)}
              >
                Keep Editing
              </button>
              <button
                type="button"
                className="dc-retake-btn-primary"
                onClick={handleConfirmRetake}
              >
                Yes, Retake Strip ›
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
