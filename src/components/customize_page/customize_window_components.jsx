"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getFilterCss } from "@/lib/filters";
import { loadStripSession, saveCustomizeState } from "@/lib/session_storage";
import FiltersComponent from "@/components/customize_page/filters_component";
import FrameBackground, { getBgSrc } from "@/components/customize_page/frame_background";
import StickerComponents, { StickersOverlay } from "@/components/customize_page/stickers_components";
import TranslationComponent from "@/components/customize_page/translation_component";
import DownloadComponents from "@/components/customize_page/download_component";

const FOOTER_LABELS = {
  en:  "OmoideCam",
  ko:  "오모이드캠",
  zh:  "思忆相机",
  ja:  "おもいでカメラ",
  bay: "ᜂᜋᜓᜁᜇᜒᜃ᜔ᜀᜋ᜔",
};

export default function CustomizeWindowComponent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const paramCols   = parseInt(searchParams.get("cols")   || "0", 10);
  const paramPhotos = parseInt(searchParams.get("photos") || "0", 10);

  const [rawPhotos,           setRawPhotos]           = useState([]);
  const [layoutCols,          setLayoutCols]          = useState(paramCols || 1);
  const [layoutPhotos,        setLayoutPhotos]        = useState(paramPhotos || 4);
  const [selectedFilter,      setSelectedFilter]      = useState("none");
  const [selectedBg,          setSelectedBg]          = useState(null);
  const [selectedSticker,     setSelectedSticker]     = useState(null);
  const [selectedTranslation, setSelectedTranslation] = useState("en");
  const [loadingSession,      setLoadingSession]      = useState(true);

  const hydratedRef = useRef(false);

  // Load user's photos + customize choices from browser-session local storage
  useEffect(() => {
    let active = true;
    loadStripSession()
      .then(({ photos, layout, customize }) => {
        if (!active) return;
        setRawPhotos(photos);

        if (!paramCols && layout?.cols) {
          setLayoutCols(layout.cols);
        }
        if (!paramPhotos && layout?.photos) {
          setLayoutPhotos(layout.photos);
        } else if (!paramPhotos && photos.length > 0) {
          setLayoutPhotos(photos.length);
        }

        if (customize) {
          setSelectedFilter(customize.selectedFilter ?? "none");
          setSelectedBg(customize.selectedBg ?? null);
          setSelectedSticker(customize.selectedSticker ?? null);
          setSelectedTranslation(customize.selectedTranslation ?? "en");
        }

        hydratedRef.current = true;
        setLoadingSession(false);
      })
      .catch(() => {
        if (!active) return;
        hydratedRef.current = true;
        setLoadingSession(false);
      });

    return () => {
      active = false;
    };
  }, [paramCols, paramPhotos]);

  // Persist customization changes in the current browser session so page reload preserves them
  useEffect(() => {
    if (!hydratedRef.current) return;
    saveCustomizeState({
      selectedFilter,
      selectedBg,
      selectedSticker,
      selectedTranslation,
    });
  }, [selectedFilter, selectedBg, selectedSticker, selectedTranslation]);

  const cssFilter    = getFilterCss(selectedFilter);
  const slotCount    = Math.max(layoutPhotos, rawPhotos.length);
  const slots        = Array.from({ length: slotCount }, (_, i) => rawPhotos[i] ?? null);
  const previewPhoto = rawPhotos[0] ?? null;
  const activeBgSrc  = selectedBg ? getBgSrc(selectedBg) : null;
  const footerText   = FOOTER_LABELS[selectedTranslation] ?? "OmoideCam";
  const isWideStrip  = layoutCols >= 2;
  const hasPhotos    = rawPhotos.length > 0;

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

        .cw-left-header {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-shrink: 0;
        }

        .cw-preview-label {
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #5b7fcb;
          letter-spacing: 2px;
          text-shadow: 0 3px 0px #a8c4f0;
        }

        .cw-new-btn {
          background: #d4dcf7;
          border: 2px solid #8198ed;
          border-radius: 6px;
          padding: 6px 10px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.28rem, 0.7vw, 0.42rem);
          color: #5b7fcb;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.12s, transform 0.12s;
        }

        .cw-new-btn:hover {
          background: #c4d0f8;
          transform: translateY(-1px);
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
          width: clamp(110px, 52%, 185px);
          background: #ffffff;
          background-size: cover;
          background-position: center;
          padding: clamp(4px, 0.6vw, 7px) clamp(4px, 0.6vw, 7px) 0;
          gap: clamp(2px, 0.3vw, 4px);
          box-shadow: 0 6px 28px rgba(100,120,190,0.25), 0 2px 8px rgba(0,0,0,0.1);
          transition: background-image 0.3s;
          overflow: hidden;
        }

        .cw-strip--wide {
          width: clamp(190px, 76%, 300px);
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
          opacity: 0.85;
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

        /* Empty session card */
        .cw-empty-card {
          background: #ffffff;
          border: 3px solid #8198ed;
          border-radius: 14px;
          padding: clamp(20px, 4vw, 32px);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 16px;
          text-align: center;
          max-width: 340px;
          box-shadow: 0 8px 24px rgba(100,120,190,0.2);
        }

        .cw-empty-title {
          font-size: clamp(0.55rem, 1.5vw, 0.85rem);
          color: #5b7fcb;
          margin: 0;
          line-height: 1.8;
        }

        .cw-empty-desc {
          font-size: clamp(0.32rem, 0.9vw, 0.48rem);
          color: #8792c4;
          margin: 0;
          line-height: 2;
        }

        .cw-empty-btn {
          background: #8198ed;
          color: #ffffff;
          border: none;
          border-radius: 8px;
          padding: 12px 18px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.4rem, 1vw, 0.58rem);
          cursor: pointer;
          box-shadow: 3px 3px 0px #5b6fbc;
        }

        .cw-empty-btn:hover {
          background: #7088e0;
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

        /* ════════════════════════════════════════════════════
           MOBILE
        ════════════════════════════════════════════════════ */
        @media (max-width: 768px) {
          .cw-page {
            flex-direction: column;
            min-height: 100dvh;
          }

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
          .cw-strip       { width: clamp(140px, 46vw, 210px); }
          .cw-strip--wide { width: clamp(220px, 76vw, 320px); }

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
          <div className="cw-left-header">
            <span className="cw-preview-label">Preview</span>
            <button
              className="cw-new-btn"
              onClick={() => router.push("/selection")}
              title="Start a new photo strip"
            >
              ← New
            </button>
          </div>

          <div className="cw-strip-outer">
            {!loadingSession && !hasPhotos ? (
              <div className="cw-empty-card">
                <p className="cw-empty-title">No photos in this session</p>
                <p className="cw-empty-desc">
                  Photos stay saved while your browser is open and clear when you exit. Take or upload new photos to start customizing!
                </p>
                <button
                  className="cw-empty-btn"
                  onClick={() => router.push("/selection")}
                >
                  ← Take / Upload Photos
                </button>
              </div>
            ) : (
              <div
                className={`cw-strip${isWideStrip ? " cw-strip--wide" : ""}`}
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
                          style={{
                            filter: cssFilter || "none",
                            imageRendering: selectedFilter === "pixelate" ? "pixelated" : "auto",
                          }}
                        />
                      )}
                    </div>
                  ))}
                </div>

                <StickersOverlay selectedSticker={selectedSticker} />

                <div className="cw-strip-footer">
                  <span
                    className={`cw-strip-footer-text${
                      ["ko", "zh", "ja"].includes(selectedTranslation)
                        ? " cw-strip-footer-text--cjk"
                        : selectedTranslation === "bay"
                        ? " cw-strip-footer-text--bay"
                        : ""
                    }`}
                  >
                    {footerText}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* DownloadComponents — PNG download + P2P QR */}
          <DownloadComponents
            rawPhotos={rawPhotos}
            filterId={selectedFilter}
            bgSrc={activeBgSrc}
            footerText={footerText}
            translationId={selectedTranslation}
            cols={layoutCols}
            selectedSticker={selectedSticker}
            disabled={loadingSession || !hasPhotos}
          />
        </div>

        {/* ══ RIGHT — scrollable sections ══ */}
        <div className="cw-right">
          <FiltersComponent
            selectedFilter={selectedFilter}
            onFilterSelect={setSelectedFilter}
            previewPhoto={previewPhoto}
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
