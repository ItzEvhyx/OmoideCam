"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { processImageFile } from "@/lib/image_utils";
import {
  saveStripPhotos,
  saveUploadDraft,
  loadUploadDraft,
} from "@/lib/session_storage";

export default function UploadPhotosComponent({ layout, onBack }) {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const layoutId = layout?.id ?? "2x6-4";
  const totalSlots = layout?.photos ?? 4;
  const cols = layout?.cols ?? 1;

  const [photos, setPhotos] = useState(() => Array(totalSlots).fill(null));
  const [processing, setProcessing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

  // Restore draft photos if the user reloaded within the same browser session
  useEffect(() => {
    let active = true;
    loadUploadDraft(layoutId).then((draft) => {
      if (!active || !draft) return;
      const padded = Array.from({ length: totalSlots }, (_, i) => draft[i] ?? null);
      setPhotos(padded);
    });
    return () => {
      active = false;
    };
  }, [layoutId, totalSlots]);

  const firstEmpty = photos.findIndex((p) => p === null);
  const isFull = firstEmpty === -1;
  const remaining = photos.filter((p) => p === null).length;

  function handleUploadClick() {
    if (isFull || processing) return;
    fileInputRef.current?.click();
  }

  async function handleFileChange(e) {
    const files = Array.from(e.target.files ?? []);
    // Reset input immediately so the same file can be re-picked
    e.target.value = "";
    if (!files.length) return;

    setProcessing(true);
    setError(null);

    try {
      const next = [...photos];
      let failedCount = 0;

      // Process sequentially to avoid mobile canvas memory spikes on 3–8 high-res photos
      for (const file of files) {
        const emptyIdx = next.findIndex((p) => p === null);
        if (emptyIdx === -1) break;

        try {
          const dataUrl = await processImageFile(file);
          next[emptyIdx] = dataUrl;
        } catch {
          failedCount++;
        }
      }

      setPhotos(next);
      await saveUploadDraft(layoutId, next);

      if (failedCount > 0) {
        setError(
          failedCount === 1
            ? "1 photo couldn't be read. Try a JPG or PNG image."
            : `${failedCount} photos couldn't be read. Try JPG or PNG images.`
        );
      }
    } catch {
      setError("Failed to process selected photo. Please try again.");
    } finally {
      setProcessing(false);
    }
  }

  async function handleRemove(idx) {
    const next = [...photos];
    next[idx] = null;
    const filled = next.filter(Boolean);
    const compacted = [...filled, ...Array(totalSlots - filled.length).fill(null)];
    setPhotos(compacted);
    setError(null);
    await saveUploadDraft(layoutId, compacted);
  }

  async function handleConfirm() {
    if (!isFull || confirming || processing) return;
    setConfirming(true);
    setError(null);

    try {
      const validPhotos = photos.filter(Boolean);
      await saveStripPhotos(validPhotos, {
        id: layoutId,
        cols,
        photos: totalSlots,
      });
      await saveUploadDraft(layoutId, []);

      const params = new URLSearchParams({
        layout: layoutId,
        cols: String(cols),
        photos: String(totalSlots),
      });
      router.push(`/customize?${params.toString()}`);
    } catch {
      setError("Could not save photos locally. Please try again.");
      setConfirming(false);
    }
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

        /* ── Outer window ── */
        .up-window {
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100, 120, 190, 0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          width: clamp(300px, 88vw, 720px);
          max-height: 90dvh;
          animation: upPopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes upPopIn {
          0%   { opacity: 0; transform: scale(0.88); }
          60%  { opacity: 1; transform: scale(1.04); }
          100% { opacity: 1; transform: scale(1); }
        }

        /* ── Title bar ── */
        .up-titlebar {
          background: #8198ed;
          padding: 8px 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ed;
          flex-shrink: 0;
        }

        .up-titlebar-title {
          font-size: clamp(0.5rem, 1.6vw, 0.9rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .up-titlebar-buttons { display: flex; gap: 4px; }

        .up-btn-win {
          width: clamp(22px, 3vw, 32px);
          height: clamp(22px, 3vw, 32px);
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #8198ed;
          font-size: clamp(0.3rem, 0.7vw, 0.5rem);
          cursor: default;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 4px;
          font-family: 'Press Start 2P', monospace;
          padding: 0;
          white-space: nowrap;
          flex-shrink: 0;
        }

        /* ── Scrollable body ── */
        .up-body {
          background: #EFEFFF;
          display: flex;
          flex-direction: row;
          align-items: flex-start;
          padding: clamp(12px, 2vw, 20px);
          gap: clamp(12px, 2vw, 24px);
          overflow-y: auto;
          overflow-x: hidden;
          flex: 1;
          min-height: 0;
          scrollbar-width: thin;
          scrollbar-color: #8198ed #d4dcf7;
        }

        .up-body::-webkit-scrollbar       { width: 6px; }
        .up-body::-webkit-scrollbar-track { background: #d4dcf7; border-radius: 999px; }
        .up-body::-webkit-scrollbar-thumb { background: #8198ed; border-radius: 999px; }

        /* ── Drop zone ── */
        .up-drop-zone {
          flex: 1;
          min-height: clamp(120px, 22vw, 220px);
          background: #dde4f8;
          border: 3px dashed #8198ed;
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: clamp(6px, 1vw, 12px);
          padding: 12px;
          cursor: pointer;
          transition: background 0.15s, border-color 0.15s, transform 0.15s;
          user-select: none;
          align-self: stretch;
        }

        .up-drop-zone:hover:not(.up-drop-zone--full) {
          background: #ccd5f5;
          border-color: #5b7fcb;
          transform: scale(1.02);
        }

        .up-drop-zone--full {
          cursor: default;
          opacity: 0.6;
          border-style: solid;
        }

        .up-drop-icon {
          width: clamp(40px, 8vw, 64px);
          height: clamp(40px, 8vw, 64px);
          object-fit: contain;
          image-rendering: pixelated;
          opacity: 0.9;
        }

        .up-drop-label {
          font-size: clamp(0.5rem, 1.5vw, 0.9rem);
          color: #5b7fcb;
          letter-spacing: 2px;
          text-align: center;
          margin: 0;
        }

        .up-drop-hint {
          font-size: clamp(0.26rem, 0.7vw, 0.42rem);
          color: #8792c4;
          letter-spacing: 1px;
          text-align: center;
          line-height: 2;
          white-space: pre-line;
          margin: 0;
        }

        .up-error {
          font-size: clamp(0.24rem, 0.65vw, 0.38rem);
          color: #ed7070;
          text-align: center;
          line-height: 1.8;
          margin: 0;
        }

        /* ── Right preview column ── */
        .up-right {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(6px, 1vw, 12px);
          flex-shrink: 0;
          width: clamp(110px, 28vw, 210px);
        }

        .up-preview-title {
          font-size: clamp(0.4rem, 1.2vw, 0.72rem);
          color: #5b7fcb;
          letter-spacing: 2px;
          margin: 0;
        }

        .up-preview-grid {
          display: grid;
          gap: clamp(4px, 0.6vw, 7px);
          width: 100%;
        }

        .up-preview-slot {
          position: relative;
          width: 100%;
          aspect-ratio: 3 / 2;
          background: #ffffff;
          border: 2px solid #b3c1ff;
          border-radius: 4px;
          overflow: visible;
        }

        .up-preview-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 2px;
          display: block;
        }

        .up-remove-btn {
          position: absolute;
          top: -8px;
          right: -8px;
          width: clamp(16px, 2vw, 22px);
          height: clamp(16px, 2vw, 22px);
          background: #ff7d7d;
          border: 2px solid #cc4444;
          border-radius: 4px;
          color: #ffffff;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.28rem, 0.7vw, 0.42rem);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          z-index: 10;
          transition: background 0.1s, transform 0.1s;
          line-height: 1;
          padding: 0;
        }

        .up-remove-btn:hover { background: #ff4444; transform: scale(1.15); }

        /* ── Actions bar ── */
        .up-actions {
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: center;
          padding: clamp(8px, 1.2vw, 14px) clamp(12px, 2vw, 20px);
          background: #EFEFFF;
          border-top: 2px solid #d4dcf7;
          gap: clamp(8px, 1.5vw, 16px);
          flex-shrink: 0;
        }

        .up-btn-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%,
            100% 6px, 100% calc(100% - 6px),
            calc(100% - 6px) 100%, 6px 100%,
            0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          display: inline-block;
        }

        @keyframes upBtnPop {
          0%   { transform: scale(1); }
          40%  { transform: scale(0.88); }
          70%  { transform: scale(1.1); }
          100% { transform: scale(1); }
        }

        .up-btn-portal:active { animation: upBtnPop 0.22s ease-out forwards; }

        .up-back-btn {
          display: flex;
          align-items: center;
          gap: clamp(6px, 1vw, 10px);
          background: #a8b8ed;
          border: none;
          cursor: pointer;
          padding: clamp(8px, 1.2vw, 12px) clamp(12px, 1.8vw, 22px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.48rem, 1.2vw, 0.82rem);
          color: #ffffff;
          letter-spacing: 2px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%,
            100% 5px, 100% calc(100% - 5px),
            calc(100% - 5px) 100%, 5px 100%,
            0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 3px 3px 0px #7088bc, 6px 6px 0px rgba(91,111,188,0.25);
          transition: background 0.08s, box-shadow 0.08s, transform 0.08s;
          white-space: nowrap;
        }

        .up-back-btn:hover {
          background: #8fa8e0;
          transform: translate(-1px, -1px);
          box-shadow: 4px 4px 0px #7088bc;
        }

        .up-confirm-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #8198ed;
          border: none;
          cursor: pointer;
          padding: clamp(8px, 1.2vw, 12px) clamp(12px, 1.8vw, 22px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.48rem, 1.2vw, 0.82rem);
          color: #ffffff;
          letter-spacing: 2px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%,
            100% 5px, 100% calc(100% - 5px),
            calc(100% - 5px) 100%, 5px 100%,
            0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 4px 4px 0px #5b6fbc, 8px 8px 0px rgba(91,111,188,0.3);
          transition: background 0.08s, box-shadow 0.08s, transform 0.08s;
          white-space: nowrap;
        }

        .up-confirm-btn:hover:not(:disabled) {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow: 5px 5px 0px #5b6fbc;
        }

        .up-confirm-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
          box-shadow: 2px 2px 0px #5b6fbc;
        }

        /* ── Mobile ── */
        @media (max-width: 520px) {
          .up-window {
            max-height: 94dvh;
            width: 96vw;
          }

          .up-body {
            flex-direction: column;
            align-items: stretch;
          }

          .up-drop-zone {
            min-height: clamp(100px, 28vw, 150px);
            align-self: auto;
          }

          .up-right {
            width: 100%;
          }
        }
      `}</style>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <div className="up-window">
        {/* Title bar */}
        <div className="up-titlebar">
          <span className="up-titlebar-title">upload.exe</span>
          <div className="up-titlebar-buttons">
            <button className="up-btn-win">-</button>
            <button className="up-btn-win">[ ]</button>
            <button className="up-btn-win">x</button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="up-body">
          {/* Drop zone */}
          <div
            className={`up-drop-zone${isFull || processing ? " up-drop-zone--full" : ""}`}
            onClick={handleUploadClick}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/icons/upload_icon.png"
              alt="Upload"
              className="up-drop-icon"
            />
            <p className="up-drop-label">{processing ? "LOADING..." : "UPLOAD"}</p>
            <p className="up-drop-hint">
              {processing
                ? "Preparing your photos..."
                : isFull
                ? `All ${totalSlots} slots filled!`
                : `Tap to add photos\n(${remaining} of ${totalSlots} remaining)`}
            </p>
            {error && <p className="up-error">{error}</p>}
          </div>

          {/* Preview strip */}
          <div className="up-right">
            <p className="up-preview-title">Preview</p>

            <div
              className="up-preview-grid"
              style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
            >
              {photos.map((src, idx) => (
                <div key={idx} className="up-preview-slot">
                  {src ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Photo ${idx + 1}`}
                        className="up-preview-img"
                      />
                      <button
                        className="up-remove-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemove(idx);
                        }}
                        title="Remove photo"
                      >
                        x
                      </button>
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Actions — pinned to bottom */}
        <div className="up-actions">
          <div className="up-btn-portal">
            <button className="up-back-btn" onClick={onBack} disabled={confirming}>
              ← Back
            </button>
          </div>
          <div className="up-btn-portal">
            <button
              className="up-confirm-btn"
              disabled={!isFull || processing || confirming}
              onClick={handleConfirm}
            >
              {confirming ? "Saving..." : "Confirm ›"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
