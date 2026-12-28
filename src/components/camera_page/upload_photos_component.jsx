"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { processImageFile } from "@/lib/image_utils";
import {
  saveStripPhotos,
  saveUploadDraft,
  loadUploadDraft,
} from "@/lib/session_storage";
import ImageCropModal from "@/components/camera_page/image_crop_modal";

// Each filled slot stores: { rawSrc, croppedSrc, crop: { zoom, x, y } }
function normalizeDraftSlot(slot) {
  if (!slot) return null;
  if (typeof slot === "string") {
    return { rawSrc: slot, croppedSrc: slot, crop: { zoom: 1, x: 0, y: 0 } };
  }
  if (slot.croppedSrc || slot.rawSrc) {
    return {
      rawSrc: slot.rawSrc ?? slot.croppedSrc,
      croppedSrc: slot.croppedSrc ?? slot.rawSrc,
      crop: slot.crop ?? { zoom: 1, x: 0, y: 0 },
    };
  }
  return null;
}

export default function UploadPhotosComponent({ layout, onBack }) {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const layoutId = layout?.id ?? "2x6-4";
  const totalSlots = layout?.photos ?? 4;
  const cols = layout?.cols ?? 1;

  const [slots, setSlots] = useState(() => Array(totalSlots).fill(null));
  const [processing, setProcessing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

  // Queue of slot indices waiting to be cropped: [{ slotIdx, isNew }]
  const [cropQueue, setCropQueue] = useState([]);

  // Restore draft photos if user reloaded within the same browser session
  useEffect(() => {
    let active = true;
    loadUploadDraft(layoutId).then((draft) => {
      if (!active || !draft) return;
      const padded = Array.from({ length: totalSlots }, (_, i) =>
        normalizeDraftSlot(draft[i] ?? null)
      );
      setSlots(padded);
    });
    return () => {
      active = false;
    };
  }, [layoutId, totalSlots]);

  const firstEmpty = slots.findIndex((p) => p === null);
  const isFull = firstEmpty === -1;
  const remaining = slots.filter((p) => p === null).length;

  function handleUploadClick() {
    if (isFull || processing) return;
    fileInputRef.current?.click();
  }

  async function handleFileChange(e) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;

    setProcessing(true);
    setError(null);

    try {
      const next = [...slots];
      const addedIndices = [];
      let failedCount = 0;

      for (const file of files) {
        const emptyIdx = next.findIndex((p) => p === null);
        if (emptyIdx === -1) break;

        try {
          const dataUrl = await processImageFile(file, { maxDim: 1600, quality: 0.88 });
          next[emptyIdx] = {
            rawSrc: dataUrl,
            croppedSrc: dataUrl,
            crop: { zoom: 1, x: 0, y: 0 },
          };
          addedIndices.push(emptyIdx);
        } catch {
          failedCount++;
        }
      }

      setSlots(next);
      await saveUploadDraft(layoutId, next);

      if (addedIndices.length > 0) {
        setCropQueue(addedIndices.map((slotIdx) => ({ slotIdx })));
      }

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
    const next = [...slots];
    next[idx] = null;
    const filled = next.filter(Boolean);
    const compacted = [...filled, ...Array(totalSlots - filled.length).fill(null)];
    setSlots(compacted);
    setError(null);
    await saveUploadDraft(layoutId, compacted);
  }

  function handleOpenCrop(idx) {
    if (!slots[idx]) return;
    setCropQueue([{ slotIdx: idx }]);
  }

  async function handleCropConfirm({ croppedSrc, crop }) {
    const current = cropQueue[0];
    if (!current) return;

    const next = [...slots];
    const existing = next[current.slotIdx];
    if (existing) {
      next[current.slotIdx] = {
        ...existing,
        croppedSrc,
        crop,
      };
      setSlots(next);
      await saveUploadDraft(layoutId, next);
    }

    setCropQueue((q) => q.slice(1));
  }

  function handleCropSkipAll() {
    setCropQueue([]);
  }

  function handleCropCancel() {
    setCropQueue((q) => q.slice(1));
  }

  async function handleConfirm() {
    if (!isFull || confirming || processing) return;
    setConfirming(true);
    setError(null);

    try {
      const validPhotos = slots.filter(Boolean).map((s) => s.croppedSrc);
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

  const activeCropItem = cropQueue[0] ?? null;
  const activeCropSlot = activeCropItem ? slots[activeCropItem.slotIdx] : null;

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
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          width: 100%;
          max-width: 780px;
          max-height: 88dvh;
          box-sizing: border-box;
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
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ed;
          flex-shrink: 0;
        }

        .up-titlebar-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.62rem, 1.8vw, 0.95rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .up-titlebar-buttons { display: flex; gap: 5px; }

        .up-btn-win {
          width: clamp(24px, 3vw, 32px);
          height: clamp(24px, 3vw, 32px);
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #5b7fcb;
          font-size: clamp(0.38rem, 0.8vw, 0.55rem);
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
          padding: clamp(14px, 2.2vw, 22px);
          gap: clamp(14px, 2.2vw, 24px);
          overflow-y: auto;
          overflow-x: hidden;
          flex: 1;
          min-height: 0;
          scrollbar-width: thin;
          scrollbar-color: #8198ed #d4dcf7;
          box-sizing: border-box;
        }

        .up-body::-webkit-scrollbar       { width: 6px; }
        .up-body::-webkit-scrollbar-track { background: #d4dcf7; border-radius: 999px; }
        .up-body::-webkit-scrollbar-thumb { background: #8198ed; border-radius: 999px; }

        /* ── Drop zone ── */
        .up-drop-zone {
          flex: 1;
          min-height: clamp(140px, 22vw, 240px);
          background: #dde4f8;
          border: 3px dashed #8198ed;
          border-radius: 12px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 16px;
          cursor: pointer;
          transition: background 0.15s, border-color 0.15s, transform 0.15s;
          user-select: none;
          align-self: stretch;
          box-sizing: border-box;
        }

        .up-drop-zone:hover:not(.up-drop-zone--full) {
          background: #ccd5f5;
          border-color: #5b7fcb;
          transform: scale(1.01);
        }

        .up-drop-zone--full {
          cursor: default;
          opacity: 0.7;
          border-style: solid;
        }

        .up-drop-icon {
          width: clamp(44px, 7vw, 64px);
          height: clamp(44px, 7vw, 64px);
          object-fit: contain;
          image-rendering: pixelated;
          opacity: 0.95;
        }

        .up-drop-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.7rem, 1.6vw, 1rem);
          color: #4660b8;
          letter-spacing: 2px;
          text-align: center;
          margin: 0;
        }

        .up-drop-hint {
          font-size: clamp(0.85rem, 1.4vw, 0.98rem);
          font-weight: 600;
          color: #475890;
          text-align: center;
          line-height: 1.5;
          white-space: pre-line;
          margin: 0;
        }

        .up-error {
          font-size: 0.85rem;
          font-weight: 700;
          color: #d64545;
          text-align: center;
          line-height: 1.4;
          margin: 0;
        }

        /* ── Right preview column ── */
        .up-right {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
          width: clamp(160px, 34vw, 260px);
        }

        .up-preview-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.55rem, 1.2vw, 0.78rem);
          color: #4660b8;
          letter-spacing: 1.5px;
          margin: 0;
        }

        .up-preview-sub {
          font-size: 0.82rem;
          font-weight: 600;
          color: #526399;
          margin: 0;
          text-align: center;
        }

        .up-preview-grid {
          display: grid;
          gap: 10px;
          width: 100%;
        }

        .up-preview-slot {
          position: relative;
          width: 100%;
          aspect-ratio: 3 / 2;
          background: #ffffff;
          border: 2.5px solid #9db0f2;
          border-radius: 6px;
          overflow: visible;
        }

        .up-preview-slot--filled {
          cursor: pointer;
        }

        .up-preview-slot--filled:hover {
          border-color: #5b7fcb;
        }

        .up-preview-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 4px;
          display: block;
        }

        .up-slot-placeholder {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.85rem;
          font-weight: 700;
          color: #8f9fd4;
        }

        .up-crop-badge {
          position: absolute;
          bottom: 5px;
          left: 5px;
          background: rgba(50, 68, 138, 0.86);
          color: #ffffff;
          border: none;
          border-radius: 5px;
          padding: 4px 8px;
          font-size: 0.74rem;
          font-weight: 700;
          cursor: pointer;
          z-index: 8;
          line-height: 1.1;
        }

        .up-crop-badge:hover {
          background: #4660b8;
        }

        .up-remove-btn {
          position: absolute;
          top: -8px;
          right: -8px;
          width: 24px;
          height: 24px;
          background: #ff6b6b;
          border: 2px solid #c93b3b;
          border-radius: 6px;
          color: #ffffff;
          font-weight: 800;
          font-size: 0.8rem;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          z-index: 10;
          transition: background 0.1s, transform 0.1s;
          line-height: 1;
          padding: 0;
        }

        .up-remove-btn:hover { background: #e64545; transform: scale(1.12); }

        /* ── Actions bar ── */
        .up-actions {
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          background: #EFEFFF;
          border-top: 2px solid #d4dcf7;
          gap: 12px;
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
          gap: 8px;
          background: #8fa2e8;
          border: none;
          cursor: pointer;
          padding: 11px 18px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.6rem, 1.3vw, 0.85rem);
          color: #ffffff;
          letter-spacing: 1px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%,
            100% 5px, 100% calc(100% - 5px),
            calc(100% - 5px) 100%, 5px 100%,
            0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 3px 3px 0px #6379c4;
          transition: background 0.08s, box-shadow 0.08s, transform 0.08s;
          white-space: nowrap;
        }

        .up-back-btn:hover {
          background: #7b90df;
          transform: translate(-1px, -1px);
        }

        .up-confirm-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #6c84e8;
          border: none;
          cursor: pointer;
          padding: 11px 18px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.6rem, 1.3vw, 0.85rem);
          color: #ffffff;
          letter-spacing: 1px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%,
            100% 5px, 100% calc(100% - 5px),
            calc(100% - 5px) 100%, 5px 100%,
            0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 4px 4px 0px #4f64bd;
          transition: background 0.08s, box-shadow 0.08s, transform 0.08s;
          white-space: nowrap;
        }

        .up-confirm-btn:hover:not(:disabled) {
          background: #5b75e0;
          transform: translate(-1px, -1px);
        }

        .up-confirm-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
          box-shadow: 2px 2px 0px #4f64bd;
        }

        /* ── Mobile: stack drop zone above compact 2-column preview grid ── */
        @media (max-width: 600px) {
          .up-window {
            max-height: 86dvh;
            width: 100%;
          }

          .up-body {
            flex-direction: column;
            align-items: stretch;
            padding: 12px;
            gap: 14px;
          }

          .up-drop-zone {
            min-height: 120px;
            padding: 14px 12px;
            align-self: auto;
          }

          .up-right {
            width: 100%;
          }

          .up-preview-grid {
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 10px;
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
                ? `All ${totalSlots} slots filled!\nTap any photo to zoom & crop.`
                : `Tap to add photos\n(${remaining} of ${totalSlots} remaining)`}
            </p>
            {error && <p className="up-error">{error}</p>}
          </div>

          {/* Preview strip */}
          <div className="up-right">
            <p className="up-preview-title">Preview</p>
            <p className="up-preview-sub">Tap a photo to zoom &amp; crop</p>

            <div
              className="up-preview-grid"
              style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
            >
              {slots.map((slot, idx) => (
                <div
                  key={idx}
                  className={`up-preview-slot${slot ? " up-preview-slot--filled" : ""}`}
                  onClick={() => slot && handleOpenCrop(idx)}
                >
                  {slot ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={slot.croppedSrc}
                        alt={`Photo ${idx + 1}`}
                        className="up-preview-img"
                      />
                      <button
                        type="button"
                        className="up-crop-badge"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenCrop(idx);
                        }}
                        title="Zoom & crop photo"
                      >
                        Crop
                      </button>
                      <button
                        type="button"
                        className="up-remove-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemove(idx);
                        }}
                        title="Remove photo"
                        aria-label={`Remove photo ${idx + 1}`}
                      >
                        ✕
                      </button>
                    </>
                  ) : (
                    <span className="up-slot-placeholder">{idx + 1}</span>
                  )}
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

      {/* Interactive Zoom & Drag Crop Modal */}
      {activeCropItem && activeCropSlot && (
        <ImageCropModal
          key={`${activeCropItem.slotIdx}-${activeCropSlot.rawSrc.slice(-16)}`}
          src={activeCropSlot.rawSrc}
          initialCrop={activeCropSlot.crop}
          title={`Crop Photo ${activeCropItem.slotIdx + 1}`}
          subtitle={
            cropQueue.length > 1
              ? `Adjusting photo ${activeCropItem.slotIdx + 1} (${cropQueue.length} remaining)`
              : "Zoom and drag to frame your photo for the strip"
          }
          confirmLabel={cropQueue.length > 1 ? "Apply & Next" : "Apply Crop"}
          skipLabel={cropQueue.length > 1 ? "Auto-Crop Rest" : null}
          onConfirm={handleCropConfirm}
          onSkip={handleCropSkipAll}
          onCancel={handleCropCancel}
        />
      )}
    </>
  );
}
