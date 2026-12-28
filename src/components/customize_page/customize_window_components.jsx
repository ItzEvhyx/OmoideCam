"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getFilterCss } from "@/lib/filters";
import { getStripDimensions, drawFilteredSlot } from "@/lib/strip_compositor";
import {
  DEFAULT_ADJUSTMENTS,
  normalizeAdjustments,
  hasActiveAdjustments,
} from "@/lib/photo_adjustments";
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

// Staggered spawn spots so adding multiple stickers spreads them out visibly
const SPAWN_SPOTS = [
  { x: 50, y: 24 },
  { x: 24, y: 42 },
  { x: 76, y: 56 },
  { x: 30, y: 74 },
  { x: 72, y: 20 },
  { x: 50, y: 50 },
];

function makeStickerUid() {
  return `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Lightweight 60fps canvas slot used when any photographic adjustment slider is active
function AdjustedPhotoSlot({ src, alt, filterId, cssFilter, adjustments }) {
  const canvasRef = useRef(null);
  const imgRef = useRef(null);
  const loadedSrcRef = useRef(null);
  const needsCanvas = hasActiveAdjustments(adjustments) || filterId === "pixelate";

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !img.naturalWidth) return;
    const w = 420;
    const h = 280;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    drawFilteredSlot(ctx, img, 0, 0, w, h, filterId, adjustments);
  }, [filterId, adjustments]);

  useEffect(() => {
    if (!needsCanvas || !src) return;
    let rafId = null;

    const schedulePaint = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => paint());
    };

    if (loadedSrcRef.current === src && imgRef.current?.naturalWidth) {
      schedulePaint();
    } else {
      const img = new window.Image();
      img.onload = () => {
        imgRef.current = img;
        loadedSrcRef.current = src;
        schedulePaint();
      };
      img.src = src;
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [needsCanvas, src, paint]);

  if (!needsCanvas) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        className="cw-slot-img"
        draggable={false}
        style={{ filter: cssFilter || "none" }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      className="cw-slot-img"
    />
  );
}

export default function CustomizeWindowComponent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const paramCols   = parseInt(searchParams.get("cols")   || "0", 10);
  const paramPhotos = parseInt(searchParams.get("photos") || "0", 10);

  const [rawPhotos,           setRawPhotos]           = useState([]);
  const [layoutCols,          setLayoutCols]          = useState(paramCols || 1);
  const [layoutPhotos,        setLayoutPhotos]        = useState(paramPhotos || 4);
  const [selectedFilter,      setSelectedFilter]      = useState("none");
  const [filterAdjustments,   setFilterAdjustments]   = useState(() => ({ ...DEFAULT_ADJUSTMENTS }));
  const [showAdjustments,     setShowAdjustments]     = useState(false);
  const [selectedBg,          setSelectedBg]          = useState(null);
  const [customBg,            setCustomBg]            = useState(null);
  const [placedStickers,      setPlacedStickers]      = useState([]);
  const [activeStickerUid,    setActiveStickerUid]    = useState(null);
  const [selectedTranslation, setSelectedTranslation] = useState("en");
  const [footerColor,         setFooterColor]         = useState("#8198ed");
  const [loadingSession,      setLoadingSession]      = useState(true);

  const hydratedRef = useRef(false);
  const stripRef = useRef(null);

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
          const restoredFilter = customize.selectedFilter ?? "none";
          const restoredAdj = normalizeAdjustments(customize.filterAdjustments);
          setSelectedFilter(restoredFilter);
          setFilterAdjustments(restoredAdj);
          if (restoredFilter !== "none" || hasActiveAdjustments(restoredAdj)) {
            setShowAdjustments(true);
          }
          setSelectedBg(customize.selectedBg ?? null);
          setCustomBg(customize.customBg ?? null);
          setPlacedStickers(Array.isArray(customize.placedStickers) ? customize.placedStickers : []);
          setSelectedTranslation(customize.selectedTranslation ?? "en");
          setFooterColor(customize.footerColor ?? "#8198ed");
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
      filterAdjustments,
      selectedBg,
      customBg,
      placedStickers,
      selectedTranslation,
      footerColor,
    });
  }, [
    selectedFilter,
    filterAdjustments,
    selectedBg,
    customBg,
    placedStickers,
    selectedTranslation,
    footerColor,
  ]);

  const handleFilterSelect = useCallback((filterId) => {
    setSelectedFilter(filterId);
    setShowAdjustments(true);
  }, []);

  const handleAdjustmentChange = useCallback((key, value) => {
    setFilterAdjustments((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleResetAdjustments = useCallback(() => {
    setFilterAdjustments({ ...DEFAULT_ADJUSTMENTS });
  }, []);

  const isWideStrip = layoutCols >= 2;

  const handleAddSticker = useCallback(
    (stickerId) => {
      setPlacedStickers((prev) => {
        const spot = SPAWN_SPOTS[prev.length % SPAWN_SPOTS.length];
        const newItem = {
          uid: makeStickerUid(),
          stickerId,
          x: spot.x,
          y: spot.y,
          size: isWideStrip ? 22 : 30,
          rotate: 0,
        };
        setActiveStickerUid(newItem.uid);
        return [...prev, newItem];
      });
    },
    [isWideStrip]
  );

  const handleMoveSticker = useCallback((uid, x, y) => {
    setPlacedStickers((prev) =>
      prev.map((s) => (s.uid === uid ? { ...s, x, y } : s))
    );
  }, []);

  const handleResizeSticker = useCallback((uid, deltaPct) => {
    setPlacedStickers((prev) =>
      prev.map((s) =>
        s.uid === uid
          ? { ...s, size: Math.max(12, Math.min(54, (s.size ?? 30) + deltaPct)) }
          : s
      )
    );
  }, []);

  const handleRemoveSticker = useCallback((uid) => {
    setPlacedStickers((prev) => prev.filter((s) => s.uid !== uid));
    setActiveStickerUid((curr) => (curr === uid ? null : curr));
  }, []);

  const handleClearStickers = useCallback(() => {
    setPlacedStickers([]);
    setActiveStickerUid(null);
  }, []);

  const cssFilter    = getFilterCss(selectedFilter);
  const slotCount    = Math.max(layoutPhotos, rawPhotos.length);
  const slots        = Array.from({ length: slotCount }, (_, i) => rawPhotos[i] ?? null);
  const previewPhoto = rawPhotos[0] ?? null;
  const activeBgSrc  = selectedBg ? getBgSrc(selectedBg, customBg) : null;
  const stripDims    = getStripDimensions(slotCount, layoutCols);
  const footerText   = FOOTER_LABELS[selectedTranslation] ?? "OmoideCam";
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
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          animation: cwFadeIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          min-height: 100vh;
        }

        @keyframes cwFadeIn {
          0%   { opacity: 0; transform: scale(0.97); }
          100% { opacity: 1; transform: scale(1); }
        }

        /* ════════════════════════════════════════════════════
           LEFT — 44%, sticky (generous room for 2x larger preview strip)
        ════════════════════════════════════════════════════ */
        .cw-left {
          width: 44%;
          flex-shrink: 0;
          position: sticky;
          top: 0;
          height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          padding: clamp(14px, 2vw, 26px) clamp(14px, 2vw, 24px);
          gap: 10px;
          background: transparent;
          border-right: 2px solid rgba(129, 152, 237, 0.25);
          box-sizing: border-box;
          overflow: hidden;
        }

        .cw-left::-webkit-scrollbar { display: none; }

        .cw-left-header {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-shrink: 0;
          position: relative;
          z-index: 5;
        }

        .cw-preview-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.95rem, 2.2vw, 1.5rem);
          color: #4b6cc4;
          letter-spacing: 2px;
          text-shadow: 0 3px 0px #b9cdf5;
        }

        .cw-new-btn {
          background: #ffffff;
          border: 2px solid #7d93e8;
          border-radius: 8px;
          padding: 7px 12px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.85rem;
          font-weight: 700;
          color: #4660b8;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.12s, transform 0.12s;
        }

        .cw-new-btn:hover {
          background: #e5ecff;
          transform: translateY(-1px);
        }

        .cw-strip-outer {
          flex: 1 1 auto;
          min-height: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: safe center;
          gap: 12px;
          width: 100%;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 14px 16px;
          box-sizing: border-box;
          scrollbar-width: thin;
          scrollbar-color: rgba(108, 132, 232, 0.5) transparent;
        }

        .cw-strip-outer::-webkit-scrollbar       { width: 6px; }
        .cw-strip-outer::-webkit-scrollbar-thumb { background: rgba(108, 132, 232, 0.45); border-radius: 999px; }

        .cw-strip {
          display: flex;
          flex-direction: column;
          width: clamp(230px, 24vw, 340px);
          background: #ffffff;
          background-size: cover;
          background-position: center;
          padding: clamp(8px, 0.9vw, 12px) clamp(8px, 0.9vw, 12px) 0;
          gap: clamp(5px, 0.55vw, 8px);
          box-shadow: 0 10px 32px rgba(80,104,180,0.3), 0 3px 10px rgba(0,0,0,0.14);
          transition: background-image 0.3s;
          overflow: visible;
          position: relative;
          flex-shrink: 0;
        }

        .cw-strip--wide {
          width: clamp(300px, 31vw, 430px);
        }

        .cw-strip-grid {
          display: grid;
          gap: clamp(5px, 0.55vw, 8px);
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
          pointer-events: none;
          user-select: none;
          transition: filter 0.3s ease;
        }

        .cw-strip-footer {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(18px, 2.4vw, 34px) 0 clamp(14px, 1.8vw, 24px);
          flex-shrink: 0;
          pointer-events: none;
        }

        .cw-strip-footer-text {
          font-size: clamp(0.68rem, 1.15vw, 0.92rem);
          color: #6b84e6;
          letter-spacing: clamp(2px, 0.35vw, 4px);
          white-space: nowrap;
          text-align: center;
          font-family: 'Press Start 2P', monospace;
          transition: font-size 0.2s, font-weight 0.2s, letter-spacing 0.2s;
        }

        .cw-strip-footer-text--cjk {
          font-family: 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', sans-serif;
          font-size: clamp(1.05rem, 1.7vw, 1.4rem);
          font-weight: 700;
          letter-spacing: 2px;
        }

        .cw-strip-footer-text--bay {
          font-family: 'Noto Sans Tagalog', sans-serif;
          font-size: clamp(1.1rem, 1.8vw, 1.5rem);
          font-weight: 700;
          letter-spacing: 1.5px;
        }

        .cw-drag-tip {
          font-size: 0.82rem;
          font-weight: 600;
          color: #465994;
          background: rgba(255, 255, 255, 0.85);
          border: 1.5px solid #c4d0f8;
          border-radius: 999px;
          padding: 5px 12px;
          text-align: center;
          margin: 0;
        }

        /* Empty session card */
        .cw-empty-card {
          background: #ffffff;
          border: 3px solid #8198ed;
          border-radius: 16px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 14px;
          text-align: center;
          max-width: 340px;
          box-shadow: 0 8px 24px rgba(100,120,190,0.2);
        }

        .cw-empty-title {
          font-family: 'Press Start 2P', monospace;
          font-size: 0.78rem;
          color: #4660b8;
          margin: 0;
          line-height: 1.6;
        }

        .cw-empty-desc {
          font-size: 0.92rem;
          font-weight: 500;
          color: #4a5b91;
          margin: 0;
          line-height: 1.5;
        }

        .cw-empty-btn {
          background: #6c84e8;
          color: #ffffff;
          border: none;
          border-radius: 10px;
          padding: 12px 18px;
          font-family: 'Press Start 2P', monospace;
          font-size: 0.62rem;
          cursor: pointer;
          box-shadow: 3px 3px 0px #4f64bd;
        }

        .cw-empty-btn:hover {
          background: #5b75e0;
        }

        /* ════════════════════════════════════════════════════
           RIGHT — 62%, #EFEFFF, sticky + internal scroll
        ════════════════════════════════════════════════════ */
        .cw-right {
          flex: 1;
          min-width: 0;
          position: sticky;
          top: 0;
          height: 100vh;
          overflow-y: auto;
          overflow-x: hidden;
          padding: clamp(20px, 2.8vw, 34px) clamp(20px, 3vw, 44px) clamp(40px, 5vw, 60px);
          display: flex;
          flex-direction: column;
          gap: clamp(26px, 3.4vw, 42px);
          background: #EFEFFF;
          box-sizing: border-box;
          scrollbar-width: thin;
          scrollbar-color: #6c84e8 #d4dcf7;
        }

        .cw-right::-webkit-scrollbar         { width: 8px; }
        .cw-right::-webkit-scrollbar-track   { background: #d4dcf7; border-radius: 999px; }
        .cw-right::-webkit-scrollbar-thumb   { background: #6c84e8; border-radius: 999px; }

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
            border-bottom: 2px solid rgba(129, 152, 237, 0.25);
            overflow: visible;
            padding: 18px 16px 20px;
          }

          .cw-strip-outer { min-height: unset; overflow: visible; padding: 12px 10px 6px; }
          .cw-strip       { width: clamp(220px, 70vw, 310px); }
          .cw-strip--wide { width: clamp(270px, 88vw, 380px); }

          .cw-right {
            width: 100%;
            position: static;
            height: auto;
            overflow-y: visible;
            min-height: unset;
            padding: 20px 16px 48px;
          }
        }
      `}</style>

      <div className="cw-page">

        {/* ══ LEFT — sticky preview ══ */}
        <div
          className="cw-left"
          onClick={(e) => {
            if (!e.target.closest("[data-sticker-uid]")) {
              setActiveStickerUid(null);
            }
          }}
        >
          <div className="cw-left-header">
            <span className="cw-preview-label">Preview</span>
            <button
              type="button"
              className="cw-new-btn"
              onClick={() => router.push("/selection")}
              title="Start a new photo strip"
            >
              ← New Strip
            </button>
          </div>

          <div className="cw-strip-outer">
            {!loadingSession && !hasPhotos ? (
              <div className="cw-empty-card">
                <p className="cw-empty-title">No photos in this session</p>
                <p className="cw-empty-desc">
                  Your photos stay saved while your browser is open and clear automatically when you exit. Take or upload new photos to start customizing!
                </p>
                <button
                  type="button"
                  className="cw-empty-btn"
                  onClick={() => router.push("/selection")}
                >
                  ← Take / Upload Photos
                </button>
              </div>
            ) : (
              <>
                <div
                  ref={stripRef}
                  className={`cw-strip${isWideStrip ? " cw-strip--wide" : ""}`}
                  style={activeBgSrc ? { backgroundImage: `url(${activeBgSrc})` } : undefined}
                  onClick={(e) => {
                    if (!e.target.closest("[data-sticker-uid]")) {
                      setActiveStickerUid(null);
                    }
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
                          <AdjustedPhotoSlot
                            src={url}
                            alt={`Photo ${i + 1}`}
                            filterId={selectedFilter}
                            cssFilter={cssFilter}
                            adjustments={filterAdjustments}
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  <StickersOverlay
                    placedStickers={placedStickers}
                    activeStickerUid={activeStickerUid}
                    stripRef={stripRef}
                    onSelectSticker={setActiveStickerUid}
                    onMoveSticker={handleMoveSticker}
                    onResizeSticker={handleResizeSticker}
                    onRemoveSticker={handleRemoveSticker}
                  />

                  <div className="cw-strip-footer">
                    <span
                      className={`cw-strip-footer-text${
                        ["ko", "zh", "ja"].includes(selectedTranslation)
                          ? " cw-strip-footer-text--cjk"
                          : selectedTranslation === "bay"
                          ? " cw-strip-footer-text--bay"
                          : ""
                      }`}
                      style={{ color: footerColor }}
                    >
                      {footerText}
                    </span>
                  </div>
                </div>

                {placedStickers.length > 0 && (
                  <p className="cw-drag-tip">
                    Drag stickers to move · Tap a sticker to resize or remove
                  </p>
                )}
              </>
            )}
          </div>

          {/* DownloadComponents — PNG download + P2P QR */}
          <DownloadComponents
            rawPhotos={rawPhotos}
            filterId={selectedFilter}
            filterAdjustments={filterAdjustments}
            bgSrc={activeBgSrc}
            footerText={footerText}
            footerColor={footerColor}
            translationId={selectedTranslation}
            cols={layoutCols}
            placedStickers={placedStickers}
            disabled={loadingSession || !hasPhotos}
          />
        </div>

        {/* ══ RIGHT — scrollable sections ══ */}
        <div className="cw-right">
          <FiltersComponent
            selectedFilter={selectedFilter}
            onFilterSelect={handleFilterSelect}
            previewPhoto={previewPhoto}
            adjustments={filterAdjustments}
            showAdjustments={showAdjustments}
            onToggleAdjustments={() => setShowAdjustments((v) => !v)}
            onAdjustmentChange={handleAdjustmentChange}
            onResetAdjustments={handleResetAdjustments}
          />

          <FrameBackground
            selectedBg={selectedBg}
            customBg={customBg}
            stripAspectRatio={stripDims.aspectRatio}
            stripExportWidth={stripDims.canvasW}
            stripExportHeight={stripDims.canvasH}
            onBgSelect={setSelectedBg}
            onCustomBgChange={setCustomBg}
          />

          <StickerComponents
            placedStickers={placedStickers}
            onAddSticker={handleAddSticker}
            onClearStickers={handleClearStickers}
          />

          <TranslationComponent
            selectedTranslation={selectedTranslation}
            onTranslationSelect={setSelectedTranslation}
            footerColor={footerColor}
            onFooterColorSelect={setFooterColor}
          />
        </div>
      </div>
    </>
  );
}
