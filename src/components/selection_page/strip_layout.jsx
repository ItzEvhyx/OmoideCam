"use client";

import { useState, useRef, useCallback } from "react";

const LAYOUTS = [
  { id: "2x6-2", label: "2x6", sublabel: "2 PHOTO", cols: 1, photos: 2 },
  { id: "2x6-3", label: "2x6", sublabel: "3 PHOTO", cols: 1, photos: 3 },
  { id: "2x6-4", label: "2x6", sublabel: "4 PHOTO", cols: 1, photos: 4 },
  { id: "4x6-6", label: "4x6", sublabel: "6 PHOTO", cols: 2, photos: 6 },
  { id: "4x6-8", label: "4x6", sublabel: "8 PHOTO", cols: 2, photos: 8 },
];

function StripPreview({ layout, focus }) {
  const slots = Array.from({ length: layout.photos });

  return (
    <div className={`strip-paper ${layout.cols === 2 ? "strip-paper--wide" : ""} ${focus ? "strip-paper--focus" : "strip-paper--peek"}`}>
      <div className="strip-top-margin" />
      <div
        className="strip-photos-grid"
        style={{ gridTemplateColumns: `repeat(${layout.cols}, 1fr)` }}
      >
        {slots.map((_, i) => (
          <div key={i} className="strip-photo-slot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/images/placeholder_strip_480.png"
              srcSet="/assets/images/placeholder_strip_480.png 480w, /assets/images/placeholder_strip_960.png 960w"
              sizes="(max-width: 640px) 180px, 240px"
              alt="placeholder"
              loading="eager"
              decoding="async"
              className="strip-photo-img"
            />
          </div>
        ))}
      </div>
      <div className="strip-footer-bar">
        {focus && <span className="strip-footer-text">OmoideCam</span>}
      </div>
    </div>
  );
}

export default function StripLayout({ onSelect, onBack }) {
  const [focusIdx, setFocusIdx] = useState(0);
  const scrollRef  = useRef(null);
  const isScrolling = useRef(false);

  const canPrev = focusIdx > 0;
  const canNext = focusIdx < LAYOUTS.length - 1;
  const curr = LAYOUTS[focusIdx];

  // Scroll the snap container to a given index programmatically (buttons)
  const scrollToIdx = useCallback((idx) => {
    const el = scrollRef.current;
    if (!el) return;
    isScrolling.current = true;
    el.scrollTo({ left: el.offsetWidth * idx, behavior: "smooth" });
    setFocusIdx(idx);
    // Release lock after scroll animation (~400ms)
    setTimeout(() => { isScrolling.current = false; }, 420);
  }, []);

  // When user swipes, update focusIdx to the snapped item
  function handleScroll() {
    if (isScrolling.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollLeft / el.offsetWidth);
    if (idx !== focusIdx) setFocusIdx(idx);
  }

  return (
    <>
      <style>{`
        @keyframes focusPop {
          0%   { transform: scale(0.82); opacity: 0.4; }
          60%  { transform: scale(1.06); opacity: 1; }
          100% { transform: scale(1);    opacity: 1; }
        }

        @keyframes stripPopIn {
          0%   { opacity: 0; transform: scale(0.88); }
          60%  { opacity: 1; transform: scale(1.04); }
          100% { opacity: 1; transform: scale(1); }
        }

        .sl-root {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(10px, 1.4vw, 18px);
          animation: stripPopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          padding: 10px 0 20px 0;
          box-sizing: border-box;
        }

        .sl-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.85rem, 2.2vw, 1.45rem);
          color: #5b7fcb;
          text-shadow: 0 4px 0px #a8c4f0;
          letter-spacing: 3px;
          line-height: 1.5;
          margin: 0;
          text-align: center;
          position: relative;
          z-index: 2;
        }

        .sl-carousel {
          width: 100%;
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: center;
          gap: 0;
          position: relative;
        }

        .sl-nav-btn {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.5vw, 1.8rem);
          color: #ffffff;
          background: #8198ed;
          border: 3px solid #5b6fbc;
          border-radius: 8px;
          width: clamp(34px, 4.5vw, 52px);
          height: clamp(34px, 4.5vw, 52px);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 3px 4px 0px #5b6fbc;
          transition: transform 0.08s, box-shadow 0.08s;
          flex-shrink: 0;
          line-height: 1;
          z-index: 10;
          margin: 0 clamp(8px, 1.5vw, 20px);
        }

        .sl-nav-btn:hover:not(:disabled) {
          transform: translate(-1px, -1px);
          box-shadow: 4px 5px 0px #5b6fbc;
        }

        .sl-nav-btn:active:not(:disabled) {
          transform: translate(2px, 2px);
          box-shadow: 1px 1px 0px #5b6fbc;
        }

        .sl-nav-btn:disabled {
          opacity: 0.25;
          cursor: default;
          box-shadow: none;
        }

        .sl-stage {
          /* Snap scroll container */
          display: flex;
          flex-direction: row;
          align-items: center;
          overflow-x: scroll;
          overflow-y: hidden;
          scroll-snap-type: x mandatory;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
          width: clamp(260px, 70vw, 760px);
          position: relative;
          padding: 12px 0 16px 0;
          gap: 0;
          /* Smooth momentum on iOS */
          scroll-behavior: smooth;
        }

        .sl-stage::-webkit-scrollbar { display: none; }

        /* Each full-width snap slide */
        .sl-snap-slide {
          flex: 0 0 100%;
          scroll-snap-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }

        /* ── Strip paper ── */
        .strip-paper {
          background: #ffffff;
          border-radius: 0;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          transition: box-shadow 0.2s, transform 0.2s;
        }

        .strip-paper--focus {
          animation: focusPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          width: clamp(135px, 16vw, 210px);
          box-shadow:
            0 8px 28px rgba(100, 120, 190, 0.28),
            0 2px 8px rgba(0,0,0,0.10);
        }

        .strip-paper--wide.strip-paper--focus {
          width: clamp(235px, 27vw, 370px);
        }

        .strip-paper--peek {
          width: clamp(100px, 13vw, 170px);
          box-shadow: 0 2px 8px rgba(100,120,190,0.12);
        }

        .strip-paper--wide.strip-paper--peek {
          width: clamp(180px, 22vw, 300px);
        }

        .strip-top-margin {
          height: clamp(4px, 0.6vw, 8px);
          background: #ffffff;
          flex-shrink: 0;
        }

        .strip-photos-grid {
          display: grid;
          gap: clamp(4px, 0.6vw, 7px);
          background: #ffffff;
          margin: 0 clamp(4px, 0.6vw, 9px);
          overflow: hidden;
        }

        .strip-photo-slot {
          position: relative;
          width: 100%;
          aspect-ratio: 3 / 2;
          background: #e8eaf6;
          overflow: hidden;
        }

        .strip-photo-img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          image-rendering: auto;
          transform: translateZ(0);
        }

        /* ── Thick polaroid footer — matches customize page preview ── */
        .strip-footer-bar {
          /* Generous top padding = the thick white polaroid bottom */
          padding: clamp(14px, 2.2vw, 28px) 0 clamp(10px, 1.6vw, 20px);
          background: #ffffff;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .strip-footer-text {
          font-family: 'Press Start 2P', monospace;
          /* Larger, clearly visible text */
          font-size: clamp(0.28rem, 0.65vw, 0.46rem);
          color: #8198ed;
          letter-spacing: clamp(1px, 0.3vw, 4px);
          white-space: nowrap;
          opacity: 0.85;
        }

        /* Focus label */
        .sl-focus-label {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
        }

        .strip-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.68rem, 1.3vw, 0.92rem);
          color: #3f58b5;
          margin: 0;
          letter-spacing: 1px;
        }

        .strip-sublabel {
          font-family: var(--font-geist-sans), system-ui, sans-serif;
          font-size: clamp(0.9rem, 1.2vw, 1.05rem);
          font-weight: 700;
          color: #495b91;
          margin: 0;
          letter-spacing: 0.5px;
        }

        /* Dots */
        .sl-dots {
          display: flex;
          flex-direction: row;
          gap: 6px;
          align-items: center;
        }

        .sl-dot {
          width: clamp(6px, 0.9vw, 10px);
          height: clamp(6px, 0.9vw, 10px);
          border-radius: 50%;
          background: #c8d0f0;
          transition: background 0.2s, transform 0.2s;
        }

        .sl-dot--active {
          background: #8198ed;
          transform: scale(1.3);
        }

        /* Action buttons */
        .sl-actions {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: clamp(10px, 2vw, 20px);
        }

        .sl-btn-portal {
          background: #ffffff;
          clip-path: polygon(
            7px 0%, calc(100% - 7px) 0%,
            100% 7px, 100% calc(100% - 7px),
            calc(100% - 7px) 100%, 7px 100%,
            0% calc(100% - 7px), 0% 7px
          );
          padding: 5px;
          display: inline-block;
        }

        @keyframes slBtnPop {
          0%   { transform: scale(1); }
          40%  { transform: scale(0.88); }
          70%  { transform: scale(1.1); }
          100% { transform: scale(1); }
        }

        .sl-btn-portal:active { animation: slBtnPop 0.22s ease-out forwards; }

        .sl-back-btn {
          display: flex;
          align-items: center;
          gap: clamp(6px, 1vw, 10px);
          background: #a8b8ed;
          border: none;
          cursor: pointer;
          padding: clamp(10px, 1.5vw, 16px) clamp(18px, 2.5vw, 30px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.65rem, 1.6vw, 1.1rem);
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

        .sl-back-btn:hover {
          background: #8fa8e0;
          transform: translate(-1px, -1px);
          box-shadow: 4px 4px 0px #7088bc;
        }

        .sl-confirm-btn {
          display: flex;
          align-items: center;
          gap: clamp(6px, 1vw, 10px);
          background: #8198ed;
          border: none;
          cursor: pointer;
          padding: clamp(10px, 1.5vw, 16px) clamp(18px, 2.5vw, 30px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.65rem, 1.6vw, 1.1rem);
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

        .sl-confirm-btn:hover {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow: 5px 5px 0px #5b6fbc;
        }
      `}</style>

      <div className="sl-root">
        <p className="sl-title">Choose Layout</p>

        <div className="sl-carousel">
          <button
            className="sl-nav-btn"
            onClick={() => scrollToIdx(Math.max(0, focusIdx - 1))}
            disabled={!canPrev}
          >‹</button>

          {/* Snap-scroll stage — swipeable on mobile, button-driven on desktop */}
          <div
            className="sl-stage"
            ref={scrollRef}
            onScroll={handleScroll}
          >
            {LAYOUTS.map((layout, i) => (
              <div key={layout.id} className="sl-snap-slide">
                <StripPreview layout={layout} focus={i === focusIdx} />
                <div className="sl-focus-label">
                  <p className="strip-label">{layout.label}</p>
                  <p className="strip-sublabel">{layout.sublabel}</p>
                </div>
              </div>
            ))}
          </div>

          <button
            className="sl-nav-btn"
            onClick={() => scrollToIdx(Math.min(LAYOUTS.length - 1, focusIdx + 1))}
            disabled={!canNext}
          >›</button>
        </div>

        <div className="sl-dots">
          {LAYOUTS.map((_, i) => (
            <div
              key={i}
              className={`sl-dot ${i === focusIdx ? "sl-dot--active" : ""}`}
              onClick={() => scrollToIdx(i)}
              style={{ cursor: "pointer" }}
            />
          ))}
        </div>

        <div className="sl-actions">
          <div className="sl-btn-portal">
            <button className="sl-back-btn" onClick={onBack}>← Back</button>
          </div>
          <div className="sl-btn-portal">
            <button
              className="sl-confirm-btn"
              onClick={() => onSelect && onSelect(curr)}
            >
              Confirm ›
            </button>
          </div>
        </div>
      </div>
    </>
  );
}