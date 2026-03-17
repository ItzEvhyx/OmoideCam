"use client";

import Image from "next/image";
import { useState } from "react";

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
            <Image
              src="/assets/images/placeholder_image.png"
              alt="placeholder"
              fill
              style={{ objectFit: "cover" }}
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

  const canPrev = focusIdx > 0;
  const canNext = focusIdx < LAYOUTS.length - 1;

  const prev = focusIdx > 0 ? LAYOUTS[focusIdx - 1] : null;
  const curr = LAYOUTS[focusIdx];
  const next = focusIdx < LAYOUTS.length - 1 ? LAYOUTS[focusIdx + 1] : null;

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
          gap: clamp(14px, 2.2vw, 28px);
          animation: stripPopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          padding: 4px 0 16px 0;
          box-sizing: border-box;
        }

        .sl-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.8rem, 2.2vw, 1.5rem);
          color: #5b7fcb;
          text-shadow: 0 4px 0px #a8c4f0;
          letter-spacing: 3px;
          margin: 0;
          text-align: center;
        }

        /* ── Carousel viewport ── */
        .sl-carousel {
          width: 100%;
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: center;
          gap: 0;
          position: relative;
        }

        /* Nav buttons */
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

        /* ── The three-slot stage ── */
        .sl-stage {
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: center;
          /* clips the peeking side strips */
          overflow: hidden;
          width: clamp(220px, 55vw, 620px);
          position: relative;
          padding: 12px 0 16px 0;
        }

        /* Peek slots — left and right, clipped to ~50% */
        .sl-peek-slot {
          flex-shrink: 0;
          /* peek slot is half the focus width visually */
          width: clamp(40px, 7vw, 80px);
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0.45;
          transition: opacity 0.2s;
          overflow: hidden;
          /* clips the strip so only half is visible */
          position: relative;
        }

        .sl-peek-slot--left {
          /* show right half of left strip */
          justify-content: flex-end;
        }

        .sl-peek-slot--right {
          /* show left half of right strip */
          justify-content: flex-start;
        }

        /* Focus slot */
        .sl-focus-slot {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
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

        /* Focus — full size, strong shadow */
        .strip-paper--focus {
          animation: focusPop 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          width: clamp(100px, 14vw, 180px);
          box-shadow:
            0 8px 28px rgba(100, 120, 190, 0.28),
            0 2px 8px rgba(0,0,0,0.10);
        }

        /* Wide (4x6) focus */
        .strip-paper--wide.strip-paper--focus {
          width: clamp(190px, 26vw, 340px);
        }

        /* Peek — smaller, faded */
        .strip-paper--peek {
          width: clamp(80px, 12vw, 150px);
          box-shadow: 0 2px 8px rgba(100,120,190,0.12);
        }

        .strip-paper--wide.strip-paper--peek {
          width: clamp(152px, 22vw, 280px);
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

        .strip-footer-bar {
          height: clamp(14px, 2.2vw, 26px);
          background: #ffffff;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .strip-footer-text {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.16rem, 0.55vw, 0.34rem);
          color: #8198ed;
          letter-spacing: clamp(0.5px, 0.15vw, 2px);
          white-space: nowrap;
        }

        /* Focus label */
        .sl-focus-label {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }

        .strip-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.35rem, 1vw, 0.62rem);
          color: #5b7fcb;
          margin: 0;
          letter-spacing: 1px;
        }

        .strip-sublabel {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.3rem, 0.85vw, 0.52rem);
          color: #8792C4;
          margin: 0;
          letter-spacing: 1px;
        }

        /* Dot indicators */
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

        /* ── Action buttons ── */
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

        .sl-btn-portal:active {
          animation: slBtnPop 0.22s ease-out forwards;
        }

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

        .sl-confirm-btn:not(:hover) {
          /* always enabled visually — layout is always selected (default = first) */
        }

        .sl-confirm-btn:hover {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow: 5px 5px 0px #5b6fbc;
        }
      `}</style>

      <div className="sl-root">
        <p className="sl-title">Choose Layout</p>

        {/* Carousel */}
        <div className="sl-carousel">
          {/* Left nav */}
          <button
            className="sl-nav-btn"
            onClick={() => setFocusIdx(i => Math.max(0, i - 1))}
            disabled={!canPrev}
          >‹</button>

          {/* Stage: peek left | focus center | peek right */}
          <div className="sl-stage">
            {/* Left peek */}
            <div className="sl-peek-slot sl-peek-slot--left">
              {prev && <StripPreview layout={prev} focus={false} />}
            </div>

            {/* Center focus */}
            <div className="sl-focus-slot">
              <StripPreview key={focusIdx} layout={curr} focus={true} />
              <div className="sl-focus-label">
                <p className="strip-label">{curr.label}</p>
                <p className="strip-sublabel">{curr.sublabel}</p>
              </div>
            </div>

            {/* Right peek */}
            <div className="sl-peek-slot sl-peek-slot--right">
              {next && <StripPreview layout={next} focus={false} />}
            </div>
          </div>

          {/* Right nav */}
          <button
            className="sl-nav-btn"
            onClick={() => setFocusIdx(i => Math.min(LAYOUTS.length - 1, i + 1))}
            disabled={!canNext}
          >›</button>
        </div>

        {/* Dot indicators */}
        <div className="sl-dots">
          {LAYOUTS.map((_, i) => (
            <div
              key={i}
              className={`sl-dot ${i === focusIdx ? "sl-dot--active" : ""}`}
              onClick={() => setFocusIdx(i)}
              style={{ cursor: "pointer" }}
            />
          ))}
        </div>

        {/* Back + Confirm */}
        <div className="sl-actions">
          <div className="sl-btn-portal">
            <button className="sl-back-btn" onClick={onBack}>
              ← Back
            </button>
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