"use client";

import { useEffect, useState, useCallback, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { receiveStripFromQR } from "@/lib/p2p_share";
import { triggerBlobDownload } from "@/lib/strip_compositor";

function DownloadPageInner() {
  const searchParams = useSearchParams();
  const roomId = searchParams.get("r");
  const key = searchParams.get("k");
  const legacyToken = searchParams.get("token");

  const [status, setStatus] = useState("connecting"); // checking | connecting | receiving | ready | error
  const [progress, setProgress] = useState(0);
  const [stripBlob, setStripBlob] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  const missingRoomError = !roomId
    ? legacyToken
      ? "This QR code is from an older session. Please generate a fresh QR code on OmoideCam."
      : "No photo strip link found. Please scan a valid OmoideCam QR code."
    : null;

  const stripUrl = useMemo(() => {
    if (!stripBlob) return null;
    return URL.createObjectURL(stripBlob);
  }, [stripBlob]);

  const canShareFile = useMemo(() => {
    if (!stripBlob || typeof navigator === "undefined" || typeof navigator.canShare !== "function") {
      return false;
    }
    try {
      const testFile = new File([stripBlob], "omoidecam_strip.png", {
        type: "image/png",
      });
      return navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  }, [stripBlob]);

  // Revoke object URL when it changes or unmounts
  useEffect(() => {
    if (!stripUrl) return;
    return () => {
      URL.revokeObjectURL(stripUrl);
    };
  }, [stripUrl]);

  useEffect(() => {
    if (!roomId) return;

    const stop = receiveStripFromQR(roomId, key, {
      onStatus: (s) => setStatus(s),
      onProgress: (pct) => setProgress(pct),
      onBlob: (blob) => {
        setStripBlob(blob);
        setStatus("ready");
      },
      onError: (msg) => {
        setError(msg);
        setStatus("error");
      },
    });

    return () => stop();
  }, [roomId, key, attempt]);

  const handleRetry = useCallback(() => {
    setStatus("connecting");
    setProgress(0);
    setError(null);
    setStripBlob(null);
    setAttempt((a) => a + 1);
  }, []);

  const handleDownload = useCallback(() => {
    if (!stripBlob) return;
    triggerBlobDownload(stripBlob, "omoidecam_strip.png");
  }, [stripBlob]);

  const handleShare = useCallback(async () => {
    if (!stripBlob) return;
    try {
      const file = new File([stripBlob], "omoidecam_strip.png", {
        type: "image/png",
      });
      await navigator.share({
        title: "OmoideCam Photo Strip",
        files: [file],
      });
    } catch {
      // User cancelled share sheet or unsupported — ignore
    }
  }, [stripBlob]);

  const effectiveStatus = missingRoomError ? "error" : status;
  const effectiveError = missingRoomError ?? error;
  const isLoading =
    effectiveStatus === "checking" ||
    effectiveStatus === "connecting" ||
    effectiveStatus === "receiving";

  const loadingText =
    effectiveStatus === "checking"
      ? "Checking local strip..."
      : effectiveStatus === "receiving"
      ? `Receiving your strip... ${progress}%`
      : "Connecting to original device...";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

        .dl-page {
          min-height: 100dvh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 28px 20px;
          font-family: 'Press Start 2P', monospace;
          box-sizing: border-box;
          gap: 20px;
        }

        .dl-title {
          font-size: clamp(0.9rem, 4vw, 1.4rem);
          color: #5b7fcb;
          text-shadow: 0 3px 0px #a8c4f0;
          letter-spacing: 2px;
          text-align: center;
          margin: 0;
        }

        .dl-subtitle {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: clamp(0.95rem, 2.4vw, 1.12rem);
          font-weight: 600;
          color: #41548f;
          text-align: center;
          line-height: 1.55;
          margin: 0;
          white-space: pre-line;
        }

        .dl-preview-wrap {
          background: rgba(255, 255, 255, 0.7);
          border: 3px solid #8198ed;
          border-radius: 14px;
          padding: 12px;
          box-shadow: 0 10px 30px rgba(91, 111, 188, 0.25);
          max-width: min(86vw, 340px);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .dl-preview-img {
          display: block;
          max-width: 100%;
          max-height: 52dvh;
          width: auto;
          height: auto;
          border-radius: 4px;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.14);
        }

        .dl-actions {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          width: clamp(240px, 82vw, 340px);
        }

        .dl-btn-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%, 100% 6px,
            100% calc(100% - 6px), calc(100% - 6px) 100%,
            6px 100%, 0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          width: 100%;
          box-sizing: border-box;
        }

        .dl-btn {
          width: 100%;
          background: #8198ed;
          border: none;
          cursor: pointer;
          padding: 15px 18px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.45rem, 2.5vw, 0.68rem);
          color: #ffffff;
          letter-spacing: 1.5px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%, 100% 5px,
            100% calc(100% - 5px), calc(100% - 5px) 100%,
            5px 100%, 0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 4px 4px 0px #5b6fbc, 8px 8px 0px rgba(91,111,188,0.25);
          transition: background 0.08s, transform 0.08s;
          text-align: center;
          white-space: nowrap;
        }

        .dl-btn--secondary {
          background: #a8b8ed;
          box-shadow: 3px 3px 0px #7088bc;
        }

        .dl-btn:active:not(:disabled) {
          background: #7088e0;
          transform: translate(2px, 2px);
          box-shadow: 1px 1px 0px #5b6fbc;
        }

        .dl-spinner {
          width: 40px; height: 40px;
          border: 4px solid #d4dcf7;
          border-top-color: #8198ed;
          border-radius: 50%;
          animation: dlSpin 0.7s linear infinite;
        }

        @keyframes dlSpin { to { transform: rotate(360deg); } }

        .dl-progress-bar {
          width: clamp(200px, 70vw, 280px);
          height: 12px;
          background: #d4dcf7;
          border: 2px solid #8198ed;
          border-radius: 999px;
          overflow: hidden;
        }

        .dl-progress-fill {
          height: 100%;
          background: #8198ed;
          transition: width 0.15s ease;
        }

        .dl-progress {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.95rem;
          font-weight: 700;
          color: #3f58b5;
          text-align: center;
          line-height: 1.5;
        }

        .dl-tip {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.9rem;
          font-weight: 600;
          color: #4c5d94;
          text-align: center;
          line-height: 1.5;
          max-width: 340px;
          margin: 0;
        }

        .dl-error {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.95rem;
          font-weight: 700;
          color: #c93b3b;
          text-align: center;
          line-height: 1.55;
          max-width: 360px;
          background: #fff0f0;
          border: 2px solid #f0c0c0;
          border-radius: 12px;
          padding: 16px 18px;
        }

        .dl-logo {
          font-size: clamp(0.4rem, 2.2vw, 0.65rem);
          color: #b3c1ff;
          letter-spacing: 3px;
        }
      `}</style>

      <main className="dl-page">
        <h1 className="dl-title">OmoideCam</h1>

        {isLoading && (
          <>
            <p className="dl-subtitle">
              {"Fetching your photo strip directly\nfrom the other device..."}
            </p>
            <div className="dl-spinner" />
            {progress > 0 && (
              <div className="dl-progress-bar">
                <div className="dl-progress-fill" style={{ width: `${progress}%` }} />
              </div>
            )}
            <span className="dl-progress">{loadingText}</span>
          </>
        )}

        {effectiveStatus === "error" && effectiveError && (
          <>
            <div className="dl-error">{effectiveError}</div>
            {roomId && (
              <div className="dl-actions">
                <div className="dl-btn-portal">
                  <button
                    className="dl-btn"
                    onClick={handleRetry}
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {effectiveStatus === "ready" && stripUrl && (
          <>
            <p className="dl-subtitle">
              {"Your photo strip is ready!\nTap below to save it."}
            </p>

            <div className="dl-preview-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={stripUrl}
                alt="Your OmoideCam photo strip"
                className="dl-preview-img"
              />
            </div>

            <div className="dl-actions">
              <div className="dl-btn-portal">
                <button className="dl-btn" onClick={handleDownload}>
                  Download Photostrip
                </button>
              </div>

              {canShareFile && (
                <div className="dl-btn-portal">
                  <button
                    className="dl-btn dl-btn--secondary"
                    onClick={handleShare}
                  >
                    Save / Share Image
                  </button>
                </div>
              )}
            </div>

            <p className="dl-tip">
              Tip: On mobile, you can also long-press the strip above to save it straight to your photos.
            </p>
          </>
        )}

        <span className="dl-logo">✦ omoidecam ✦</span>
      </main>
    </>
  );
}

export default function DownloadPage() {
  return (
    <Suspense fallback={null}>
      <DownloadPageInner />
    </Suspense>
  );
}
