"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { getFilteredUrl } from "@/lib/cloudinary_filter";
import FiltersComponent from "@/components/customize_page/filters_component";
import FrameBackground, { getBgSrc } from "@/components/customize_page/frame_background";
import StickerComponents, { StickersOverlay } from "@/components/customize_page/stickers_components";
import TranslationComponent from "@/components/customize_page/translation_component";
import DownloadComponents from "@/components/customize_page/download_component";

// ── CSS filter map (client-side preview) ─────────────────────────────────────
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

// ── Cloudinary transformation strings (used in signed download URLs) ─────────
// These are the actual Cloudinary effect strings passed to the API route
const CLOUDINARY_FILTERS = {
  none:        null,
  al_dente:    "e_art:al_dente",
  athena:      "e_art:athena",
  audrey:      "e_art:audrey",
  aurora:      "e_art:aurora",
  daguerre:    "e_art:daguerre",
  eucalyptus:  "e_art:eucalyptus",
  fes:         "e_art:fes",
  frost:       "e_art:frost",
  hairspray:   "e_art:hairspray",
  hokusai:     "e_art:hokusai",
  grayscale:   "e_grayscale",
  sepia:       "e_sepia",
  blur:        "e_blur:300",
  sharpen:     "e_sharpen:100",
  pixelate:    "e_pixelate:8",
};

const FOOTER_LABELS = {
  en:  "OmoideCam",
  ko:  "오모이드캠",
  zh:  "思忆相机",
  ja:  "おもいでカメラ",
  bay: "ᜂᜋᜓᜁᜇᜒᜃ᜔ᜀᜋ᜔",
};

export default function CustomizeWindowComponent() {
  const searchParams = useSearchParams();

  const layoutCols   = parseInt(searchParams.get("cols")   || "1");
  const layoutPhotos = parseInt(searchParams.get("photos") || "4");

  const [rawPhotos,           setRawPhotos]           = useState([]);
  const [cloudinaryPhotos,    setCloudinaryPhotos]    = useState([]);
  const [selectedFilter,      setSelectedFilter]      = useState("none");
  const [selectedBg,          setSelectedBg]          = useState(null);
  const [selectedSticker,     setSelectedSticker]     = useState(null);
  const [selectedTranslation, setSelectedTranslation] = useState("en");
  const [uploading,           setUploading]           = useState(true);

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

  const cssFilter        = CSS_FILTERS[selectedFilter] ?? "";
  const cloudinaryFilter = CLOUDINARY_FILTERS[selectedFilter] ?? null;
  const slots            = Array.from({ length: layoutPhotos }, (_, i) => getSlotUrl(i));
  const previewPublicId  = cloudinaryPhotos[0]?.publicId ?? null;
  const activeBgSrc      = selectedBg ? getBgSrc(selectedBg) : null;
  const footerText       = FOOTER_LABELS[selectedTranslation] ?? "OmoideCam";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');

        .cw-page {
          width: 100%;
          display: flex;
          flex-direction: row;
          align-items: stretch;
          font-family: 'Press Start 2P', monospace;
          animation: cwFadeIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          min-height: 100vh;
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
          padding: clamp(16px, 2.5vw, 32px) clamp(14px, 2vw, 24px);
          gap: clamp(10px, 1.5vw, 18px);
          background: transparent;
          border-right: 2px solid rgba(129, 152, 237, 0.2);
          box-sizing: border-box;
          overflow-y: auto;
          overflow-x: hidden;
          scrollbar-width: none;
        }

        .cw-left::-webkit-scrollbar { display: none; }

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
          min-height: 120px;
        }

        .cw-strip {
          display: flex;
          flex-direction: column;
          width: clamp(100px, 52%, 185px);
          background: #ffffff;
          background-size: cover;
          background-position: center;
          padding: clamp(4px, 0.6vw, 7px) clamp(4px, 0.6vw, 7px) 0;
          gap: clamp(2px, 0.3vw, 4px);
          box-shadow: 0 6px 28px rgba(100,120,190,0.25), 0 2px 8px rgba(0,0,0,0.1);
          transition: background-image 0.3s;
          overflow: hidden;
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

        .cw-strip-footer {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(12px, 2vw, 26px) 0 clamp(8px, 1.4vw, 18px);
          flex-shrink: 0;
        }

        .cw-strip-footer-text {
          font-size: clamp(0.28rem, 0.65vw, 0.48rem);
          color: #8198ed;
          letter-spacing: clamp(2px, 0.4vw, 5px);
          white-space: nowrap;
          text-align: center;
          opacity: 0.8;
          font-family: 'Press Start 2P', monospace;
          transition: font-size 0.2s, font-weight 0.2s, letter-spacing 0.2s;
        }

        .cw-strip-footer-text--cjk {
          font-family: 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', sans-serif;
          font-size: clamp(0.55rem, 1.2vw, 0.85rem);
          font-weight: 700;
          letter-spacing: clamp(1px, 0.2vw, 3px);
          opacity: 1;
        }

        .cw-strip-footer-text--bay {
          font-family: 'Noto Sans Tagalog', sans-serif;
          font-size: clamp(0.6rem, 1.3vw, 0.95rem);
          font-weight: 700;
          letter-spacing: clamp(1px, 0.15vw, 2px);
          opacity: 1;
        }

        /* ════════════════════════════════════════════════════
           RIGHT — 60%, #EFEFFF, sticky + internal scroll
        ════════════════════════════════════════════════════ */
        .cw-right {
          flex: 1;
          min-width: 0;
          position: sticky;
          top: 0;
          height: 100vh;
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

        .cw-section-title {
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #8198ed;
          margin: 0 0 clamp(8px, 1.2vw, 14px) 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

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

        /* ════════════════════════════════════════════════════
           MOBILE
        ════════════════════════════════════════════════════ */
        @media (max-width: 768px) {
          .cw-page { flex-direction: column; }

          .cw-left {
            width: 100%;
            position: static;
            height: auto;
            min-height: unset;
            border-right: none;
            border-bottom: 2px solid rgba(129, 152, 237, 0.2);
            overflow: visible;
            padding: clamp(16px, 4vw, 28px) clamp(16px, 5vw, 28px);
          }

          .cw-strip-outer { min-height: unset; padding: 16px 0 8px; }
          .cw-strip        { width: clamp(130px, 44vw, 210px); }

          .cw-right {
            width: 100%;
            position: static;
            height: auto;
            overflow-y: visible;
            min-height: unset;
            padding: clamp(20px, 5vw, 32px) clamp(16px, 5vw, 28px) 48px;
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
              style={{
                ...(activeBgSrc ? { backgroundImage: `url(${activeBgSrc})` } : {}),
                position: "relative",
              }}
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

              <StickersOverlay selectedSticker={selectedSticker} />

              <div className="cw-strip-footer">
                <span className={`cw-strip-footer-text${
                  ["ko","zh","ja"].includes(selectedTranslation) ? " cw-strip-footer-text--cjk" :
                  selectedTranslation === "bay" ? " cw-strip-footer-text--bay" : ""
                }`}>
                  {footerText}
                </span>
              </div>
            </div>
          </div>

          {/* DownloadComponents — PNG download + QR */}
          <DownloadComponents
            cloudinaryPhotos={cloudinaryPhotos}
            rawPhotos={rawPhotos}
            selectedFilter={cloudinaryFilter}
            cssFilter={cssFilter}
            bgSrc={activeBgSrc}
            footerText={footerText}
            cols={layoutCols}
            selectedSticker={selectedSticker}
            disabled={uploading}
          />
        </div>

        {/* ══ RIGHT — scrollable sections ══ */}
        <div className="cw-right">

          {uploading && (
            <div className="cw-upload-notice">
              <div className="cw-spinner" />
              <span>Syncing filters...</span>
            </div>
          )}

          <FiltersComponent
            selectedFilter={selectedFilter}
            onFilterSelect={setSelectedFilter}
            userPhotoPublicId={previewPublicId}
          />

          <FrameBackground
            selectedBg={selectedBg}
            onBgSelect={setSelectedBg}
          />

          <StickerComponents
            selectedSticker={selectedSticker}
            onStickerSelect={setSelectedSticker}
          />

          <TranslationComponent
            selectedTranslation={selectedTranslation}
            onTranslationSelect={setSelectedTranslation}
          />

        </div>
      </div>
    </>
  );
}