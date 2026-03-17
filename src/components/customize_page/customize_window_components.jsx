"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { getFilteredUrl } from "@/lib/cloudinary_filter";
import FiltersComponent from "@/components/customize_page/filters_component";
import FrameBackground, { getBgSrc } from "@/components/customize_page/frame_background";

// CSS filter map for instant client-side preview
const CSS_FILTERS = {
  none:        "",
  al_dente:    "sepia(0.3) saturate(1.4) brightness(1.05) contrast(1.1)",
  athena:      "brightness(1.15) saturate(0.85) contrast(0.95)",
  audrey:      "grayscale(1) contrast(1.2) brightness(0.95)",
  aurora:      "saturate(1.6) hue-rotate(10deg) brightness(1.1)",
  daguerre:    "sepia(0.7) contrast(1.1) brightness(0.9) saturate(0.8)",
  eucalyptus:  "saturate(0.7) hue-rotate(80deg) brightness(1.05)",
  fes:         "sepia(0.4) saturate(1.3) hue-rotate(-10deg) brightness(1.05)",
  frost:       "saturate(0.8) hue-rotate(180deg) brightness(1.1) contrast(0.95)",
  hairspray:   "saturate(1.8) contrast(1.2) brightness(1.05)",
  hokusai:     "saturate(0.6) contrast(1.3) hue-rotate(200deg)",
  grayscale:   "grayscale(1)",
  sepia:       "sepia(1)",
  blur:        "blur(3px)",
  sharpen:     "contrast(1.4) brightness(1.05)",
  pixelate:    "contrast(1.2) saturate(1.1)",
};

export default function CustomizeWindowComponent() {
  const searchParams = useSearchParams();

  const layoutCols   = parseInt(searchParams.get("cols")   || "1");
  const layoutPhotos = parseInt(searchParams.get("photos") || "4");

  const [rawPhotos,        setRawPhotos]        = useState([]);
  const [cloudinaryPhotos, setCloudinaryPhotos] = useState([]);
  const [selectedFilter,   setSelectedFilter]   = useState("none");
  const [selectedBg,       setSelectedBg]       = useState(null);
  const [uploading,        setUploading]         = useState(true);

  useEffect(() => {
    const raw = JSON.parse(sessionStorage.getItem("omoidecam_photos") ?? "[]");
    setRawPhotos(raw);
    if (!raw.length) { setUploading(false); return; }

    fetch("/api/upload", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ photos: raw }),
    })
      .then((r) => r.json())
      .then(({ results }) => { setCloudinaryPhotos(results ?? []); setUploading(false); })
      .catch(() => setUploading(false));
  }, []);

  function getSlotUrl(idx) {
    const cloud = cloudinaryPhotos[idx];
    return rawPhotos[idx] ?? (cloud?.secureUrl ?? null);
  }

  const cssFilter       = CSS_FILTERS[selectedFilter] ?? "";
  const slots           = Array.from({ length: layoutPhotos }, (_, i) => getSlotUrl(i));
  const previewPublicId = cloudinaryPhotos[0]?.publicId ?? null;

  // Resolve the selected background image src for the strip
  const activeBgSrc = selectedBg ? getBgSrc(selectedBg) : null;

  async function handleDownload() {
    console.log("Download — filter:", selectedFilter, "bg:", selectedBg);
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

        .cw-page {
          width: 100%;
          min-height: 100vh;
          display: flex;
          flex-direction: row;
          align-items: flex-start;
          font-family: 'Press Start 2P', monospace;
          animation: cwFadeIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes cwFadeIn {
          0%   { opacity: 0; transform: scale(0.97); }
          100% { opacity: 1; transform: scale(1); }
        }

        /* ════════════════════════════════════════════════════
           LEFT — 40%, sticky
        ════════════════════════════════════════════════════ */
        .cw-left {
          width: 40%;
          flex-shrink: 0;
          position: sticky;
          top: 0;
          height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          padding: clamp(20px, 3vw, 36px) clamp(16px, 2.5vw, 28px);
          gap: clamp(12px, 1.8vw, 20px);
          background: transparent;
          border-right: 2px solid rgba(129, 152, 237, 0.2);
          box-sizing: border-box;
          overflow: hidden;
        }

        .cw-preview-label {
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #5b7fcb;
          letter-spacing: 2px;
          text-shadow: 0 3px 0px #a8c4f0;
          align-self: flex-start;
          flex-shrink: 0;
        }

        .cw-strip-outer {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 0;
        }

        /* Strip — white by default, background image applied when chosen */
        .cw-strip {
          display: flex;
          flex-direction: column;
          width: min(54%, 190px);
          background: #ffffff;
          background-size: cover;
          background-position: center;
          padding: clamp(4px, 0.6vw, 7px) clamp(4px, 0.6vw, 7px) 0 clamp(4px, 0.6vw, 7px);
          gap: clamp(2px, 0.3vw, 4px);
          box-shadow: 0 6px 28px rgba(100,120,190,0.25), 0 2px 8px rgba(0,0,0,0.1);
          transition: background-image 0.3s;
        }

        .cw-strip-grid {
          display: grid;
          gap: clamp(2px, 0.3vw, 4px);
        }

        .cw-strip-slot {
          position: relative;
          width: 100%;
          aspect-ratio: 3 / 2;
          overflow: hidden;
          background: #e0e8f8;
        }

        .cw-strip-slot--empty {
          animation: cwSlotPulse 2s ease-in-out infinite;
        }

        @keyframes cwSlotPulse {
          0%, 100% { background: #dce6f8; }
          50%       { background: #c8d6f5; }
        }

        .cw-slot-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: filter 0.3s ease;
        }

        /* Thick polaroid footer */
        .cw-strip-footer {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(14px, 2.2vw, 28px) 0 clamp(10px, 1.6vw, 20px);
          flex-shrink: 0;
        }

        .cw-strip-footer-text {
          font-size: clamp(0.3rem, 0.7vw, 0.5rem);
          color: #8198ed;
          letter-spacing: clamp(2px, 0.4vw, 5px);
          white-space: nowrap;
          text-align: center;
          opacity: 0.8;
        }

        /* Download button */
        .cw-download-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%, 100% 6px,
            100% calc(100% - 6px), calc(100% - 6px) 100%,
            6px 100%, 0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          width: 100%;
          display: block;
          flex-shrink: 0;
        }

        @keyframes cwBtnPop {
          0%   { transform: scale(1); }
          40%  { transform: scale(0.88); }
          70%  { transform: scale(1.1); }
          100% { transform: scale(1); }
        }

        .cw-download-portal:active { animation: cwBtnPop 0.22s ease-out forwards; }

        .cw-download-btn {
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
        }

        .cw-download-btn:hover {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow: 5px 5px 0px #5b6fbc;
        }

        /* ════════════════════════════════════════════════════
           RIGHT — 60%, #EFEFFF, internal scroll
        ════════════════════════════════════════════════════ */
        .cw-right {
          flex: 1;
          min-width: 0;
          height: 100vh;
          position: sticky;
          top: 0;
          overflow-y: auto;
          overflow-x: hidden;
          padding: clamp(20px, 3vw, 36px) clamp(20px, 3.5vw, 48px) clamp(40px, 5vw, 60px);
          display: flex;
          flex-direction: column;
          gap: clamp(28px, 4vw, 48px);
          background: #EFEFFF;
          box-sizing: border-box;
          scrollbar-width: thin;
          scrollbar-color: #8198ed #d4dcf7;
        }

        .cw-right::-webkit-scrollbar         { width: 7px; }
        .cw-right::-webkit-scrollbar-track   { background: #d4dcf7; border-radius: 999px; }
        .cw-right::-webkit-scrollbar-thumb   { background: #8198ed; border-radius: 999px; }

        /* Section title */
        .cw-section-title {
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #8198ed;
          margin: 0 0 clamp(8px, 1.2vw, 14px) 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        /* Sync notice */
        .cw-upload-notice {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 10px;
          color: #8792c4;
          font-size: clamp(0.22rem, 0.65vw, 0.4rem);
          letter-spacing: 1px;
          opacity: 0.8;
        }

        .cw-spinner {
          width: 14px; height: 14px;
          border: 2px solid #d4dcf7;
          border-top-color: #8198ed;
          border-radius: 50%;
          animation: cwSpin 0.7s linear infinite;
          flex-shrink: 0;
        }

        @keyframes cwSpin { to { transform: rotate(360deg); } }

        /* Mobile */
        @media (max-width: 640px) {
          .cw-page  { flex-direction: column; }
          .cw-left  {
            width: 100%;
            position: static;
            height: auto;
            border-right: none;
            border-bottom: 2px solid rgba(129,152,237,0.2);
            overflow: visible;
          }
          .cw-strip-outer { padding: 20px 0; }
          .cw-strip        { width: clamp(120px, 48%, 200px); }
          .cw-right {
            width: 100%;
            height: auto;
            min-height: unset;
            position: static;
            overflow-y: visible;
          }
        }
      `}</style>

      <div className="cw-page">

        {/* ══ LEFT — sticky preview ══ */}
        <div className="cw-left">
          <span className="cw-preview-label">Preview</span>

          <div className="cw-strip-outer">
            <div
              className="cw-strip"
              style={activeBgSrc ? { backgroundImage: `url(${activeBgSrc})` } : {}}
            >
              <div
                className="cw-strip-grid"
                style={{ gridTemplateColumns: `repeat(${layoutCols}, 1fr)` }}
              >
                {slots.map((url, i) => (
                  <div
                    key={i}
                    className={`cw-strip-slot${url ? "" : " cw-strip-slot--empty"}`}
                  >
                    {url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={`Photo ${i + 1}`}
                        className="cw-slot-img"
                        style={{ filter: cssFilter || "none" }}
                      />
                    )}
                  </div>
                ))}
              </div>

              <div className="cw-strip-footer">
                <span className="cw-strip-footer-text">OmoideCam</span>
              </div>
            </div>
          </div>

          <div className="cw-download-portal">
            <button className="cw-download-btn" onClick={handleDownload}>
              Download
            </button>
          </div>
        </div>

        {/* ══ RIGHT — scrollable sections ══ */}
        <div className="cw-right">

          {uploading && (
            <div className="cw-upload-notice">
              <div className="cw-spinner" />
              <span>Syncing filters...</span>
            </div>
          )}

          {/* Filters */}
          <FiltersComponent
            selectedFilter={selectedFilter}
            onFilterSelect={setSelectedFilter}
            userPhotoPublicId={previewPublicId}
          />

          {/* Background — uses FrameBackground, drives the strip bg */}
          <FrameBackground
            selectedBg={selectedBg}
            onBgSelect={setSelectedBg}
          />

          {/* Stickers stub */}
          <div>
            <h2 className="cw-section-title">Stickers</h2>
            {/* StickersComponent goes here */}
          </div>

          {/* Translation stub */}
          <div>
            <h2 className="cw-section-title">Translation</h2>
            {/* TranslationComponent goes here */}
          </div>

        </div>
      </div>
    </>
  );
}