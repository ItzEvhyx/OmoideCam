"use client";

import { useRef, useState } from "react";
import { STICKER_CATEGORIES, getStickerSrc } from "@/lib/stickers_catalog";

// ── StickersOverlay ──────────────────────────────────────────────────────────
// Interactive draggable SVG stickers rendered directly inside the strip container.
// Supports mouse dragging on desktop and touch dragging on mobile via Pointer Events.
export function StickersOverlay({
  placedStickers = [],
  activeStickerUid = null,
  stripRef,
  onSelectSticker,
  onMoveSticker,
  onResizeSticker,
  onRemoveSticker,
}) {
  const dragStateRef = useRef(null);

  if (!placedStickers.length) return null;

  function handlePointerDown(e, sticker) {
    if (e.target.closest("[data-sticker-control]")) return;

    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelectSticker?.(sticker.uid);

    const stripEl = stripRef?.current;
    if (!stripEl) return;
    const rect = stripEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    dragStateRef.current = {
      uid: sticker.uid,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: sticker.x,
      startY: sticker.y,
      rectW: rect.width,
      rectH: rect.height,
    };
  }

  function handlePointerMove(e) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    e.stopPropagation();
    const dxPct = ((e.clientX - drag.startClientX) / drag.rectW) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / drag.rectH) * 100;

    const nextX = Math.max(4, Math.min(96, drag.startX + dxPct));
    const nextY = Math.max(4, Math.min(96, drag.startY + dyPct));

    onMoveSticker?.(drag.uid, nextX, nextY);
  }

  function handlePointerUp(e) {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  }

  return (
    <>
      <style>{`
        .so-sticker {
          position: absolute;
          transform: translate(-50%, -50%);
          transform-origin: center center;
          cursor: grab;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          z-index: 15;
          padding: 2px;
          border-radius: 8px;
          border: 2px solid transparent;
          transition: border-color 0.12s;
        }

        .so-sticker:active {
          cursor: grabbing;
        }

        .so-sticker--active {
          border-color: #5b75e0;
          border-style: dashed;
          background: rgba(255, 255, 255, 0.22);
          z-index: 25;
        }

        .so-sticker-img {
          width: 100%;
          height: auto;
          display: block;
          pointer-events: none;
          user-select: none;
          filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.22));
        }

        .so-delete-btn {
          position: absolute;
          top: -10px;
          right: -10px;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          border: 2px solid #ffffff;
          background: #e64c4c;
          color: #ffffff;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.72rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          line-height: 1;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
          z-index: 30;
        }

        .so-delete-btn:hover {
          background: #cc3333;
          transform: scale(1.1);
        }

        .so-size-bar {
          position: absolute;
          bottom: -14px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          gap: 4px;
          z-index: 30;
        }

        .so-size-btn {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 1.5px solid #ffffff;
          background: #5b75e0;
          color: #ffffff;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.78rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          padding: 0;
          line-height: 1;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.25);
        }

        .so-size-btn:hover {
          background: #445ec9;
        }
      `}</style>

      {placedStickers.map((sticker) => {
        const src = getStickerSrc(sticker.stickerId);
        if (!src) return null;
        const isActive = sticker.uid === activeStickerUid;

        return (
          <div
            key={sticker.uid}
            data-sticker-uid={sticker.uid}
            className={`so-sticker${isActive ? " so-sticker--active" : ""}`}
            style={{
              left: `${sticker.x}%`,
              top: `${sticker.y}%`,
              width: `${sticker.size}%`,
              transform: `translate(-50%, -50%) rotate(${sticker.rotate ?? 0}deg)`,
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => handlePointerDown(e, sticker)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            title="Drag to move sticker"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={sticker.stickerId}
              className="so-sticker-img"
              draggable={false}
            />

            {isActive && (
              <>
                <button
                  type="button"
                  data-sticker-control="delete"
                  className="so-delete-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveSticker?.(sticker.uid);
                  }}
                  title="Remove sticker"
                  aria-label="Remove sticker"
                >
                  ✕
                </button>
                <div className="so-size-bar" data-sticker-control="resize">
                  <button
                    type="button"
                    data-sticker-control="shrink"
                    className="so-size-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onResizeSticker?.(sticker.uid, -4);
                    }}
                    title="Smaller"
                    aria-label="Make sticker smaller"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    data-sticker-control="grow"
                    className="so-size-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onResizeSticker?.(sticker.uid, 4);
                    }}
                    title="Larger"
                    aria-label="Make sticker larger"
                  >
                    +
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </>
  );
}

// ── StickerComponents ────────────────────────────────────────────────────────
// Categorized 2x-scaled horizontal-scroll SVG sticker picker.
export default function StickerComponents({
  placedStickers = [],
  onAddSticker,
  onClearStickers,
}) {
  const [activeCategoryId, setActiveCategoryId] = useState(
    STICKER_CATEGORIES[0]?.id ?? "cute"
  );
  const scrollRef = useRef(null);

  const activeCategory =
    STICKER_CATEGORIES.find((c) => c.id === activeCategoryId) ?? STICKER_CATEGORIES[0];

  const countBySticker = placedStickers.reduce((acc, item) => {
    acc[item.stickerId] = (acc[item.stickerId] || 0) + 1;
    return acc;
  }, {});

  const countByCategory = STICKER_CATEGORIES.reduce((acc, cat) => {
    acc[cat.id] = cat.stickers.reduce((sum, s) => sum + (countBySticker[s.id] || 0), 0);
    return acc;
  }, {});

  function handleSelectCategory(catId) {
    setActiveCategoryId(catId);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ left: 0, behavior: "smooth" });
    }
  }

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

  return (
    <>
      <style>{`
        .sc-root {
          display: flex;
          flex-direction: column;
          width: 100%;
        }

        .sc-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 0 0 6px 0;
        }

        .sc-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.2vw, 1.5rem);
          color: #5b7fcb;
          margin: 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        .sc-hint {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: clamp(0.84rem, 1.1vw, 0.95rem);
          font-weight: 600;
          color: #4d5e94;
          margin: 0 0 10px 0;
        }

        .sc-nav {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }

        .sc-nav-btn {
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

        .sc-nav-btn:hover {
          background: #e3eaff;
          transform: translateY(-1px);
        }

        /* ── Category pill tabs ── */
        .sc-tabs {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 8px;
          overflow-x: auto;
          overflow-y: hidden;
          padding: 2px 2px 10px 2px;
          margin-bottom: 4px;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
        }

        .sc-tabs::-webkit-scrollbar { display: none; }

        .sc-tab {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #ffffff;
          border: 2px solid #b3c1ff;
          border-radius: 999px;
          padding: 7px 14px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.88rem;
          font-weight: 700;
          color: #465a99;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.12s, border-color 0.12s, color 0.12s, transform 0.1s;
        }

        .sc-tab:hover {
          background: #e4ecff;
          border-color: #7c93e8;
        }

        .sc-tab--active {
          background: #5c76e0;
          border-color: #465fc7;
          color: #ffffff;
          box-shadow: 0 3px 0 #4159bd;
        }

        .sc-tab--active:hover {
          background: #4f69d6;
        }

        .sc-tab-count {
          font-size: 0.76rem;
          font-weight: 800;
          padding: 1px 7px;
          border-radius: 999px;
          background: rgba(92, 118, 224, 0.14);
          color: #4660b8;
        }

        .sc-tab--active .sc-tab-count {
          background: rgba(255, 255, 255, 0.25);
          color: #ffffff;
        }

        .sc-tab-used {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #38b2ac;
          flex-shrink: 0;
        }

        .sc-tab--active .sc-tab-used {
          background: #a7f3d0;
        }

        /* 2x scaled horizontal scroll row */
        .sc-grid {
          display: flex;
          flex-direction: row;
          gap: clamp(14px, 1.8vw, 22px);
          overflow-x: auto;
          overflow-y: hidden;
          padding: 6px 2px 12px 2px;
          width: 100%;
          scrollbar-width: thin;
          scrollbar-color: #6c84e8 #d4dcf7;
          -webkit-overflow-scrolling: touch;
        }

        .sc-grid::-webkit-scrollbar        { height: 8px; }
        .sc-grid::-webkit-scrollbar-track  { background: #d4dcf7; border-radius: 999px; }
        .sc-grid::-webkit-scrollbar-thumb  { background: #6c84e8; border-radius: 999px; }

        .sc-item {
          position: relative;
          width: clamp(128px, 14vw, 176px);
          height: clamp(128px, 14vw, 176px);
          flex-shrink: 0;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          border-radius: 12px;
          transition: transform 0.15s cubic-bezier(0.34,1.56,0.64,1),
                      box-shadow 0.15s, border-color 0.15s;
          background: #e6ecff;
          border: 3px solid #b3c1ff;
        }

        .sc-item:hover {
          transform: scale(1.03);
          box-shadow: 0 5px 14px rgba(108, 132, 232, 0.32);
          border-color: #6c84e8;
        }

        .sc-item--active {
          border-color: #5b75e0;
          border-width: 3.5px;
          box-shadow: 0 0 0 3px rgba(108, 132, 232, 0.28),
                      0 5px 16px rgba(108, 132, 232, 0.38);
          background: #dbe4ff;
        }

        .sc-item img {
          width: 80%;
          height: 80%;
          object-fit: contain;
          pointer-events: none;
          user-select: none;
          filter: drop-shadow(0 2px 4px rgba(0,0,0,0.14));
          transition: transform 0.15s;
        }

        .sc-item:hover img {
          transform: scale(1.06);
        }

        .sc-count-badge {
          position: absolute;
          top: 8px; right: 8px;
          min-width: 26px;
          height: 26px;
          padding: 0 6px;
          background: #5b75e0;
          border: 2px solid #ffffff;
          border-radius: 999px;
          color: #ffffff;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.82rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 5;
          box-sizing: border-box;
        }

        .sc-add-tag {
          position: absolute;
          bottom: 6px;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.76rem;
          font-weight: 700;
          color: #4660b8;
          background: rgba(255,255,255,0.92);
          padding: 2px 8px;
          border-radius: 999px;
          opacity: 0;
          transition: opacity 0.15s;
        }

        .sc-item:hover .sc-add-tag {
          opacity: 1;
        }

        /* Clear All option */
        .sc-item--none {
          background: #f4f6ff;
          border-color: #c8d0f8;
          gap: 6px;
        }

        .sc-item--none:hover {
          border-color: #e07272;
          box-shadow: 0 4px 14px rgba(224,114,114,0.25);
        }

        .sc-none-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1.3rem, 2.2vw, 1.8rem);
          color: #b89898;
          line-height: 1;
          transition: color 0.15s;
        }

        .sc-none-sub {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: 0.85rem;
          font-weight: 700;
          color: #6d7394;
        }

        .sc-item--none:hover .sc-none-label,
        .sc-item--none:hover .sc-none-sub {
          color: #d64545;
        }

        .sc-item--none.sc-item--active {
          border-color: #e07272;
          box-shadow: 0 0 0 3px rgba(224,114,114,0.25);
          background: #fce8e8;
        }

        .sc-item--none.sc-item--active .sc-none-label,
        .sc-item--none.sc-item--active .sc-none-sub {
          color: #d64545;
        }

        @media (max-width: 768px) {
          .sc-nav { display: none; }
        }
      `}</style>

      <div className="sc-root">
        <div className="sc-header">
          <h2 className="sc-title">Stickers</h2>
          <div className="sc-nav">
            <button
              type="button"
              className="sc-nav-btn"
              onClick={() => scrollByDir(-1)}
              aria-label="Scroll stickers left"
            >
              ‹
            </button>
            <button
              type="button"
              className="sc-nav-btn"
              onClick={() => scrollByDir(1)}
              aria-label="Scroll stickers right"
            >
              ›
            </button>
          </div>
        </div>

        <p className="sc-hint">
          Browse categories, click any sticker to place it on your strip, then drag to move or tap to resize!
        </p>

        {/* Category navigation tabs */}
        <div className="sc-tabs" role="tablist" aria-label="Sticker categories">
          {STICKER_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategory?.id;
            const placedInCat = countByCategory[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`sc-tab${isActive ? " sc-tab--active" : ""}`}
                onClick={() => handleSelectCategory(cat.id)}
              >
                <span>{cat.label}</span>
                <span className="sc-tab-count">{cat.stickers.length}</span>
                {placedInCat > 0 && <span className="sc-tab-used" title={`${placedInCat} placed`} />}
              </button>
            );
          })}
        </div>

        <div ref={scrollRef} className="sc-grid" onWheel={handleWheel}>
          {/* Clear all stickers option */}
          <div
            className={`sc-item sc-item--none${placedStickers.length === 0 ? " sc-item--active" : ""}`}
            onClick={() => onClearStickers?.()}
            title="Clear all stickers"
          >
            <span className="sc-none-label">✕</span>
            <span className="sc-none-sub">
              {placedStickers.length > 0 ? `Clear (${placedStickers.length})` : "None"}
            </span>
          </div>

          {(activeCategory?.stickers ?? []).map((sticker) => {
            const count = countBySticker[sticker.id] || 0;
            return (
              <div
                key={sticker.id}
                className={`sc-item${count > 0 ? " sc-item--active" : ""}`}
                onClick={() => onAddSticker?.(sticker.id)}
                title={`Add ${sticker.label}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sticker.src} alt={sticker.label} loading="lazy" decoding="async" />
                {count > 0 && <span className="sc-count-badge">{count}</span>}
                <span className="sc-add-tag">+ Add</span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
