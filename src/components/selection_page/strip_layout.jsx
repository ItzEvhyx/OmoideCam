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

const VISIBLE_COUNT = 3;

function StripPreview({ layout, selected, onClick }) {
  const slots = Array.from({ length: layout.photos });

  return (
    <div
      className={`strip-card ${selected ? "strip-card--selected" : ""}`}
      onClick={onClick}
    >
      <div className={`strip-paper ${layout.cols === 2 ? "strip-paper--wide" : ""}`}>

        {/* White outer margin around photo grid */}
        <div className="strip-inner">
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
        </div>

        {/* Black footer with OmoideCam text */}
        <div className="strip-footer-bar">
          <span className="strip-footer-text">OmoideCam</span>
        </div>

      </div>

      <p className="strip-label">{layout.label}</p>
      <p className="strip-sublabel">{layout.sublabel}</p>
    </div>
  );
}

export default function StripLayout({ onSelect, onBack }) {
  const [selected, setSelected] = useState(null);
  const [offset, setOffset] = useState(0);

  const canPrev = offset > 0;
  const canNext = offset + VISIBLE_COUNT < LAYOUTS.length;
  const visible = LAYOUTS.slice(offset, offset + VISIBLE_COUNT);

  return (
    <>
      <style>{`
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

        .sl-carousel {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: clamp(8px, 1.5vw, 20px);
        }

        .sl-nav-btn {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1rem, 2.5vw, 1.8rem);
          color: #ffffff;
          background: #8198ed;
          border: 3px solid #5b6fbc;
          border-radius: 8px;
          width: clamp(34px, 4.5vw, 56px);
          height: clamp(34px, 4.5vw, 56px);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 3px 4px 0px #5b6fbc;
          transition: transform 0.08s, box-shadow 0.08s;
          flex-shrink: 0;
          line-height: 1;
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

        .sl-cards-row {
          display: flex;
          flex-direction: row;
          align-items: flex-end;
          gap: clamp(18px, 3.5vw, 48px);
        }

        /* ── Strip card ── */
        .strip-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 7px;
          cursor: pointer;
          transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
          flex-shrink: 0;
        }

        .strip-card:hover {
          transform: translateY(-6px) scale(1.05);
        }

        .strip-card--selected .strip-paper {
          outline: 4px solid #8198ed;
          outline-offset: 4px;
          box-shadow: 4px 6px 0px rgba(100,120,190,0.3),
                      0 0 0 8px rgba(129,152,237,0.2);
        }

        /* ── Strip outer shell: white background + thick black border ── */
        .strip-paper {
          width: clamp(75px, 9.5vw, 122px);
          background: #ffffff;
          border: 4px solid #111111;
          border-radius: 2px;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          box-shadow: 4px 6px 0px rgba(100,120,190,0.18);
          transition: outline 0.12s, box-shadow 0.12s;
        }

        .strip-paper--wide {
          width: clamp(142px, 18vw, 234px);
        }

        /* White padding area around the photo grid */
        .strip-inner {
          padding: clamp(4px, 0.6vw, 7px);
          background: #ffffff;
        }

        /* Photo grid — black background makes borders between slots */
        .strip-photos-grid {
          display: grid;
          gap: clamp(2px, 0.35vw, 4px);
          background: #111111;
          border: clamp(2px, 0.35vw, 4px) solid #111111;
        }

        /* Each photo slot — portrait ratio */
        .strip-photo-slot {
          position: relative;
          width: 100%;
          aspect-ratio: 4 / 3;
          background: #e8eaf6;
          overflow: hidden;
        }

        /* Thick black footer */
        .strip-footer-bar {
          height: clamp(22px, 3.5vw, 40px);
          background: #111111;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* OmoideCam text in footer */
        .strip-footer-text {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.22rem, 0.7vw, 0.45rem);
          color: #ffffff;
          letter-spacing: clamp(1px, 0.2vw, 3px);
          white-space: nowrap;
          opacity: 0.9;
        }

        /* Labels below strip */
        .strip-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.32rem, 0.95vw, 0.58rem);
          color: #5b7fcb;
          margin: 0;
          letter-spacing: 1px;
        }

        .strip-sublabel {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.28rem, 0.82vw, 0.5rem);
          color: #8792C4;
          margin: 0;
          letter-spacing: 1px;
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

        .sl-confirm-btn:disabled {
          opacity: 0.35;
          cursor: default;
          box-shadow: none;
        }

        .sl-confirm-btn:not(:disabled):hover {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow: 5px 5px 0px #5b6fbc;
        }

        @media (max-width: 640px) {
          .sl-cards-row { gap: 12px; }
          .strip-paper { width: clamp(58px, 17vw, 90px); }
          .strip-paper--wide { width: clamp(110px, 32vw, 170px); }
        }
      `}</style>

      <div className="sl-root">
        <p className="sl-title">Choose Layout</p>

        <div className="sl-carousel">
          <button
            className="sl-nav-btn"
            onClick={() => setOffset(o => Math.max(0, o - 1))}
            disabled={!canPrev}
          >‹</button>

          <div className="sl-cards-row">
            {visible.map(layout => (
              <StripPreview
                key={layout.id}
                layout={layout}
                selected={selected === layout.id}
                onClick={() => setSelected(layout.id)}
              />
            ))}
          </div>

          <button
            className="sl-nav-btn"
            onClick={() => setOffset(o => Math.min(LAYOUTS.length - VISIBLE_COUNT, o + 1))}
            disabled={!canNext}
          >›</button>
        </div>

        <div className="sl-actions">
          <div className="sl-btn-portal">
            <button className="sl-back-btn" onClick={onBack}>
              ← Back
            </button>
          </div>
          <div className="sl-btn-portal">
            <button
              className="sl-confirm-btn"
              disabled={!selected}
              onClick={() => selected && onSelect && onSelect(LAYOUTS.find(l => l.id === selected))}
            >
              Confirm ›
            </button>
          </div>
        </div>
      </div>
    </>
  );
}