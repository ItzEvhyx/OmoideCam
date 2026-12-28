"use client";

import { useRef, useState } from "react";
import { processImageFile } from "@/lib/image_utils";
import ImageCropModal from "@/components/camera_page/image_crop_modal";

const FRAME_BACKGROUNDS = [
  { id: "background1",  src: "/assets/frame_backgrounds/background1.png"  },
  { id: "background2",  src: "/assets/frame_backgrounds/background2.png"  },
  { id: "background3",  src: "/assets/frame_backgrounds/background3.png"  },
  { id: "background4",  src: "/assets/frame_backgrounds/background4.png"  },
  { id: "background5",  src: "/assets/frame_backgrounds/background5.png"  },
  { id: "background6",  src: "/assets/frame_backgrounds/background6.png"  },
  { id: "background7",  src: "/assets/frame_backgrounds/background7.png"  },
  { id: "background8",  src: "/assets/frame_backgrounds/background8.png"  },
  { id: "background9",  src: "/assets/frame_backgrounds/background9.png"  },
  { id: "background10", src: "/assets/frame_backgrounds/background10.png" },
];

export function getBgSrc(id, customBg = null) {
  if (id === "custom" && customBg?.croppedSrc) {
    return customBg.croppedSrc;
  }
  return FRAME_BACKGROUNDS.find((b) => b.id === id)?.src ?? null;
}

export default function FrameBackground({
  selectedBg,
  customBg = null,
  stripAspectRatio = 0.35,
  stripExportWidth = 740,
  stripExportHeight = 2136,
  onBgSelect,
  onCustomBgChange,
}) {
  const scrollRef = useRef(null);
  const fileInputRef = useRef(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  // Pending crop state: { rawSrc, initialCrop }
  const [cropDraft, setCropDraft] = useState(null);

  function scrollByDir(dir) {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(260, el.clientWidth * 0.65), behavior: "smooth" });
  }

  function handleWheel(e) {
    const el = scrollRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0;
      if (!atStart && !atEnd) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    try {
      const rawSrc = await processImageFile(file, { maxDim: 1600, quality: 0.9 });
      setCropDraft({
        rawSrc,
        initialCrop: { zoom: 1, x: 0, y: 0 },
      });
    } catch {
      setUploadError("Could not read that image. Try a JPG or PNG file.");
    } finally {
      setUploading(false);
    }
  }

  function handleCropConfirm({ croppedSrc, crop }) {
    if (!cropDraft) return;
    const nextCustom = {
      rawSrc: cropDraft.rawSrc,
      croppedSrc,
      crop,
    };
    onCustomBgChange?.(nextCustom);
    onBgSelect?.("custom");
    setCropDraft(null);
  }

  function handleAdjustCustom(e) {
    e.stopPropagation();
    if (!customBg?.rawSrc) return;
    setCropDraft({
      rawSrc: customBg.rawSrc,
      initialCrop: customBg.crop ?? { zoom: 1, x: 0, y: 0 },
    });
  }

  function handleRemoveCustom(e) {
    e.stopPropagation();
    onCustomBgChange?.(null);
    if (selectedBg === "custom") {
      onBgSelect?.(null);
    }
  }

  const isCustomActive = selectedBg === "custom" && Boolean(customBg?.croppedSrc);

  return (
    <>
      <style>{`
        .fb-root {
          display: flex;
          flex-direction: column;
          width: 100%;
        }

        .fb-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 0 0 12px 0;
        }

        .fb-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.2vw, 1.5rem);
          color: #5b7fcb;
          margin: 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        .fb-nav {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }

        .fb-nav-btn {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          border: 2px solid #8198ed;
          background: #ffffff;
          color: #4660b8;
          font-size: 1.2rem;
          font-weight: 700;
          line-height: 1;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 0 #b3c1ff;
          transition: background 0.12s, transform 0.1s;
        }

        .fb-nav-btn:hover {
          background: #e3eaff;
          transform: translateY(-1px);
        }

        .fb-error {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.86rem;
          font-weight: 700;
          color: #d64545;
          margin: 0 0 8px 0;
        }

        /* 2x scaled horizontal scroll row */
        .fb-grid {
          display: flex;
          flex-direction: row;
          gap: clamp(14px, 1.8vw, 22px);
          overflow-x: auto;
          overflow-y: hidden;
          padding: 4px 2px 12px 2px;
          width: 100%;
          scrollbar-width: thin;
          scrollbar-color: #6c84e8 #d4dcf7;
          -webkit-overflow-scrolling: touch;
        }

        .fb-grid::-webkit-scrollbar        { height: 8px; }
        .fb-grid::-webkit-scrollbar-track  { background: #d4dcf7; border-radius: 999px; }
        .fb-grid::-webkit-scrollbar-thumb  { background: #6c84e8; border-radius: 999px; }

        .fb-item {
          position: relative;
          width: clamp(128px, 14vw, 176px);
          height: clamp(128px, 14vw, 176px);
          flex-shrink: 0;
          border-radius: 10px;
          border: 3px solid #a8b8f5;
          overflow: hidden;
          cursor: pointer;
          background: #dde4f8;
          transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
        }

        .fb-item:hover {
          border-color: #6c84e8;
          transform: scale(1.03);
          box-shadow: 0 5px 14px rgba(108, 132, 232, 0.35);
        }

        .fb-item--active {
          border-color: #5b75e0;
          border-width: 3.5px;
          box-shadow: 0 0 0 3px rgba(108, 132, 232, 0.32),
                      0 5px 16px rgba(108, 132, 232, 0.4);
          transform: scale(1.03);
        }

        /* ── Upload custom background tile ── */
        .fb-item--upload {
          background: #e6ecff;
          border: 3px dashed #7c93e8;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px;
          box-sizing: border-box;
        }

        .fb-item--upload:hover {
          background: #d7e2ff;
          border-color: #4f68cf;
        }

        .fb-upload-icon {
          width: 40px;
          height: 40px;
          object-fit: contain;
          image-rendering: pixelated;
        }

        .fb-upload-label {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.88rem;
          font-weight: 800;
          color: #3c54b0;
          text-align: center;
          line-height: 1.25;
        }

        /* ── Custom background adjust / remove controls ── */
        .fb-adjust-btn {
          position: absolute;
          bottom: 7px;
          left: 7px;
          background: rgba(45, 62, 130, 0.9);
          color: #ffffff;
          border: 1.5px solid rgba(255, 255, 255, 0.85);
          border-radius: 6px;
          padding: 4px 9px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
          z-index: 6;
        }

        .fb-adjust-btn:hover {
          background: #364da8;
        }

        .fb-remove-custom {
          position: absolute;
          top: 7px;
          left: 7px;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 2px solid #ffffff;
          background: #e64c4c;
          color: #ffffff;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.75rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          z-index: 6;
        }

        .fb-remove-custom:hover {
          background: #c93333;
        }

        /* ── None / clear option ── */
        .fb-item--none {
          background: #f4f6ff;
          border-color: #c8d0f8;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .fb-item--none:hover {
          border-color: #ed9898;
          box-shadow: 0 4px 14px rgba(237,152,152,0.25);
        }

        .fb-none-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1.3rem, 2.2vw, 1.8rem);
          color: #b89898;
          line-height: 1;
          transition: color 0.15s;
        }

        .fb-none-sub {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.85rem;
          font-weight: 700;
          color: #6d7394;
        }

        .fb-item--none:hover .fb-none-label { color: #e07272; }

        .fb-item--none.fb-item--active {
          border-color: #e07272;
          box-shadow: 0 0 0 3px rgba(224,114,114,0.25),
                      0 4px 14px rgba(224,114,114,0.3);
          background: #fce8e8;
        }

        .fb-item--none.fb-item--active .fb-none-label,
        .fb-item--none.fb-item--active .fb-none-sub {
          color: #d64545;
        }

        .fb-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, #dde4f8 0%, #c8d3f5 100%);
          animation: fbShimmer 1.6s ease-in-out infinite;
          z-index: 0;
        }

        @keyframes fbShimmer {
          0%, 100% { opacity: 0.7; }
          50%       { opacity: 1; }
        }

        .fb-check {
          position: absolute;
          top: 8px; right: 8px;
          width: 26px;
          height: 26px;
          background: #5b75e0;
          border: 2px solid #ffffff;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 5;
          animation: fbCheckPop 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes fbCheckPop {
          0%   { transform: scale(0); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }

        .fb-check svg {
          width: 60%; height: 60%;
          stroke: #ffffff;
          stroke-width: 2.8;
          fill: none;
        }

        @media (max-width: 768px) {
          .fb-nav { display: none; }
        }
      `}</style>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />

      <div className="fb-root">
        <div className="fb-header">
          <h2 className="fb-title">Background</h2>
          <div className="fb-nav">
            <button
              type="button"
              className="fb-nav-btn"
              onClick={() => scrollByDir(-1)}
              aria-label="Scroll backgrounds left"
            >
              ‹
            </button>
            <button
              type="button"
              className="fb-nav-btn"
              onClick={() => scrollByDir(1)}
              aria-label="Scroll backgrounds right"
            >
              ›
            </button>
          </div>
        </div>

        {uploadError && <p className="fb-error">{uploadError}</p>}

        <div ref={scrollRef} className="fb-grid" onWheel={handleWheel}>
          {/* White / None option */}
          <div
            className={`fb-item fb-item--none${!selectedBg ? " fb-item--active" : ""}`}
            onClick={() => onBgSelect(null)}
            title="Plain white background"
          >
            <span className="fb-none-label">✕</span>
            <span className="fb-none-sub">White</span>
          </div>

          {/* Upload custom background card */}
          <div
            className="fb-item fb-item--upload"
            onClick={() => !uploading && fileInputRef.current?.click()}
            title="Upload your own background image"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/icons/upload_icon.png"
              alt="Upload background"
              className="fb-upload-icon"
            />
            <span className="fb-upload-label">
              {uploading ? "Loading..." : customBg ? "Replace BG" : "Upload BG"}
            </span>
          </div>

          {/* Uploaded custom background thumbnail (with Adjust + Remove) */}
          {customBg?.croppedSrc && (
            <div
              className={`fb-item${isCustomActive ? " fb-item--active" : ""}`}
              onClick={() => onBgSelect(isCustomActive ? null : "custom")}
              title="Your custom background"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={customBg.croppedSrc}
                alt="Custom background"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  zIndex: 1,
                }}
              />
              <button
                type="button"
                className="fb-remove-custom"
                onClick={handleRemoveCustom}
                title="Remove custom background"
                aria-label="Remove custom background"
              >
                ✕
              </button>
              <button
                type="button"
                className="fb-adjust-btn"
                onClick={handleAdjustCustom}
                title="Zoom & drag to adjust background"
              >
                Adjust
              </button>
              {isCustomActive && (
                <div className="fb-check">
                  <svg viewBox="0 0 12 12">
                    <polyline points="2,6 5,9 10,3" />
                  </svg>
                </div>
              )}
            </div>
          )}

          {/* Built-in frame backgrounds */}
          {FRAME_BACKGROUNDS.map((bg) => {
            const isActive = selectedBg === bg.id;
            return (
              <div
                key={bg.id}
                className={`fb-item${isActive ? " fb-item--active" : ""}`}
                onClick={() => onBgSelect(isActive ? null : bg.id)}
              >
                <div className="fb-shimmer" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bg.src}
                  alt={bg.id}
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    zIndex: 1,
                  }}
                />
                {isActive && (
                  <div className="fb-check">
                    <svg viewBox="0 0 12 12">
                      <polyline points="2,6 5,9 10,3" />
                    </svg>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Zoom & Drag Custom Background Adjuster Modal */}
      {cropDraft && (
        <ImageCropModal
          key={cropDraft.rawSrc.slice(-16)}
          src={cropDraft.rawSrc}
          initialCrop={cropDraft.initialCrop}
          aspectRatio={stripAspectRatio}
          exportWidth={stripExportWidth}
          exportHeight={stripExportHeight}
          title="Adjust Background"
          subtitle="Zoom and drag to position your custom strip background"
          confirmLabel="Apply Background"
          onConfirm={handleCropConfirm}
          onCancel={() => setCropDraft(null)}
        />
      )}
    </>
  );
}
