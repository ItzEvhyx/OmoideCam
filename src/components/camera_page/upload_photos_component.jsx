"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

export default function UploadPhotosComponent({ layout, onBack }) {
  const router = useRouter();
  const fileInputRef = useRef(null);
  const [photos, setPhotos] = useState(
    Array(layout?.photos ?? 4).fill(null)
  );

  const totalSlots = layout?.photos ?? 4;
  const cols = layout?.cols ?? 1;

  const firstEmpty = photos.findIndex((p) => p === null);
  const isFull = firstEmpty === -1;

  function handleUploadClick() {
    if (isFull) return;
    fileInputRef.current?.click();
  }

  function handleFileChange(e) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    setPhotos((prev) => {
      const next = [...prev];
      let emptyIdx = next.findIndex((p) => p === null);
      for (const file of files) {
        if (emptyIdx === -1) break;
        const url = URL.createObjectURL(file);
        next[emptyIdx] = url;
        emptyIdx = next.findIndex((p) => p === null);
      }
      return next;
    });

    e.target.value = "";
  }

  function handleRemove(idx) {
    setPhotos((prev) => {
      const next = [...prev];
      URL.revokeObjectURL(next[idx]);
      next[idx] = null;
      const filled = next.filter(Boolean);
      return [...filled, ...Array(totalSlots - filled.length).fill(null)];
    });
  }

  async function handleConfirm() {
    if (!isFull) return;

    // Convert all object URLs to base64 data URLs so they survive navigation
    const dataUrls = await Promise.all(
      photos.map((src) =>
        new Promise((resolve) => {
          const img = new window.Image();
          img.crossOrigin = "anonymous";
          img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width  = img.naturalWidth;
            canvas.height = img.naturalHeight;
            canvas.getContext("2d").drawImage(img, 0, 0);
            resolve(canvas.toDataURL("image/jpeg", 0.92));
          };
          img.onerror = () => resolve(src); // fallback — keep original
          img.src = src;
        })
      )
    );

    sessionStorage.setItem("omoidecam_photos", JSON.stringify(dataUrls));

    const params = new URLSearchParams({
      layout: layout?.id ?? "2x6-4",
      cols:   String(cols),
      photos: String(totalSlots),
    });
    router.push(`/customize?${params.toString()}`);
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

        .up-window {
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100, 120, 190, 0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          width: clamp(340px, 70vw, 720px);
          animation: upPopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes upPopIn {
          0%   { opacity: 0; transform: scale(0.88); }
          60%  { opacity: 1; transform: scale(1.04); }
          100% { opacity: 1; transform: scale(1); }
        }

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

        .up-body {
          background: #EFEFFF;
          display: flex;
          flex-direction: row;
          align-items: stretch;
          padding: clamp(12px, 2vw, 20px);
          gap: clamp(14px, 2.5vw, 28px);
        }

        .up-drop-zone {
          flex: 1;
          min-height: clamp(180px, 28vw, 300px);
          background: #dde4f8;
          border: 3px dashed #8198ed;
          border-radius: 10px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: clamp(8px, 1.2vw, 14px);
          cursor: pointer;
          transition: background 0.15s, border-color 0.15s, transform 0.15s;
          user-select: none;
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

        .up-drop-icon { image-rendering: pixelated; opacity: 0.9; }

        .up-drop-label {
          font-size: clamp(0.55rem, 1.6vw, 0.9rem);
          color: #5b7fcb;
          letter-spacing: 2px;
          text-align: center;
        }

        .up-drop-hint {
          font-size: clamp(0.28rem, 0.75vw, 0.42rem);
          color: #8792c4;
          letter-spacing: 1px;
          text-align: center;
          line-height: 2;
          white-space: pre-line;
        }

        .up-right {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(8px, 1.2vw, 14px);
          flex-shrink: 0;
          width: clamp(130px, 22vw, 210px);
        }

        .up-preview-title {
          font-size: clamp(0.45rem, 1.3vw, 0.72rem);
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

        .up-preview-slot img { border-radius: 2px; object-fit: cover; }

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

        .up-actions {
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: center;
          padding: clamp(8px, 1.2vw, 14px) clamp(12px, 2vw, 20px);
          background: #EFEFFF;
          border-top: 2px solid #d4dcf7;
          gap: clamp(8px, 1.5vw, 16px);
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
          padding: clamp(8px, 1.2vw, 12px) clamp(14px, 2vw, 22px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.5rem, 1.3vw, 0.82rem);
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
          padding: clamp(8px, 1.2vw, 12px) clamp(14px, 2vw, 22px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.5rem, 1.3vw, 0.82rem);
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

        @media (max-width: 580px) {
          .up-body { flex-direction: column; }
          .up-right { width: 100%; }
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
        <div className="up-titlebar">
          <span className="up-titlebar-title">upload.exe</span>
          <div className="up-titlebar-buttons">
            <button className="up-btn-win">-</button>
            <button className="up-btn-win">[ ]</button>
            <button className="up-btn-win">x</button>
          </div>
        </div>

        <div className="up-body">
          <div
            className={`up-drop-zone${isFull ? " up-drop-zone--full" : ""}`}
            onClick={handleUploadClick}
          >
            <Image
              src="/assets/icons/upload_icon.png"
              alt="Upload"
              width={72}
              height={72}
              className="up-drop-icon"
              style={{ imageRendering: "pixelated" }}
            />
            <p className="up-drop-label">UPLOAD</p>
            <p className="up-drop-hint">
              {isFull
                ? `All ${totalSlots} slots filled!`
                : `Click to add photos\n(${totalSlots - photos.filter(Boolean).length} of ${totalSlots} remaining)`}
            </p>
          </div>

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
                      <Image
                        src={src}
                        alt={`Photo ${idx + 1}`}
                        fill
                        sizes="120px"
                        style={{ objectFit: "cover", borderRadius: "2px" }}
                      />
                      <button
                        className="up-remove-btn"
                        onClick={(e) => { e.stopPropagation(); handleRemove(idx); }}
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

        <div className="up-actions">
          <div className="up-btn-portal">
            <button className="up-back-btn" onClick={onBack}>
              ← Back
            </button>
          </div>
          <div className="up-btn-portal">
            <button
              className="up-confirm-btn"
              disabled={!isFull}
              onClick={handleConfirm}
            >
              Confirm ›
            </button>
          </div>
        </div>
      </div>
    </>
  );
}