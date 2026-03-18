"use client";

import { useMemo, useRef } from "react";

const STICKERS = [
  { id: "sticker1", src: "/assets/stickers/sticker1.png" },
  { id: "sticker2", src: "/assets/stickers/sticker2.png" },
  { id: "sticker3", src: "/assets/stickers/sticker3.png" },
  { id: "sticker4", src: "/assets/stickers/sticker4.png" },
  { id: "sticker5", src: "/assets/stickers/sticker5.png" },
  { id: "sticker6", src: "/assets/stickers/sticker6.png" },
  { id: "sticker7", src: "/assets/stickers/sticker7.png" },
  { id: "sticker8", src: "/assets/stickers/sticker8.png" },
  { id: "sticker9", src: "/assets/stickers/sticker9.png" },
];

// How many sticker copies to scatter on the strip
const COPIES = 4;

// Seeded pseudo-random — same stickerId always gives same positions
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function strToSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

// Fixed anchor zones — corners + mid-sides, stickers sit ON the border
const ZONES = [
  { top:  4, left:  4  },  // top-left corner
  { top:  4, left: 96  },  // top-right corner
  { top: 96, left:  4  },  // bottom-left corner
  { top: 96, left: 96  },  // bottom-right corner
  { top: 50, left:  4  },  // mid-left edge
  { top: 50, left: 96  },  // mid-right edge
];

// Generate COPIES placements — each one picks a unique zone
function generatePlacements(stickerId) {
  const rand = seededRandom(strToSeed(stickerId));

  // Shuffle zone order deterministically, then take first COPIES
  const shuffled = [...ZONES].sort(() => rand() - 0.5);

  return shuffled.slice(0, COPIES).map((zone) => ({
    top:    zone.top  + (rand() - 0.5) * 6,   // ±3% nudge
    left:   zone.left + (rand() - 0.5) * 6,
    rotate: -40 + rand() * 80,                 // -40° to +40°
    scale:  1.0,                               // consistent size
  }));
}

// Pre-compute all placements once at module level so they never change
const PLACEMENTS = Object.fromEntries(
  STICKERS.map((s) => [s.id, generatePlacements(s.id)])
);

// ── StickersOverlay ──────────────────────────────────────────────────────────
// Rendered inside the strip container in customize_window_component
// selectedSticker: sticker id string | null
export function StickersOverlay({ selectedSticker }) {
  if (!selectedSticker) return null;
  const sticker = STICKERS.find((s) => s.id === selectedSticker);
  if (!sticker) return null;
  const placements = PLACEMENTS[selectedSticker];

  return (
    <>
      {placements.map((p, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={i}
          src={sticker.src}
          alt=""
          style={{
            position:        "absolute",
            top:             `${p.top}%`,
            left:            `${p.left}%`,
            width:           "clamp(48px, 34%, 88px)",
            height:          "auto",
            transform:       `translate(-50%, -50%) rotate(${p.rotate}deg) scale(${p.scale})`,
            transformOrigin: "center center",
            pointerEvents:   "none",
            userSelect:      "none",
            zIndex:          10,
            filter:          "drop-shadow(0 2px 4px rgba(0,0,0,0.22))",
          }}
        />
      ))}
    </>
  );
}

// ── StickerComponents ────────────────────────────────────────────────────────
// The picker UI — renders in the right customize panel
export default function StickerComponents({ selectedSticker, onStickerSelect }) {
  return (
    <>
      <style>{`
        .sc-root {
          display: flex;
          flex-direction: column;
          width: 100%;
        }

        .sc-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #8198ed;
          margin: 0 0 clamp(10px, 1.5vw, 18px) 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        /* 5-col first row, 4-col second row — auto-flow wraps naturally */
        .sc-grid {
          display: grid;
          grid-template-columns: repeat(5, clamp(54px, 8.5vw, 100px));
          gap: clamp(14px, 2.2vw, 28px);
          width: fit-content;
          /* Prevent overflow on narrow containers */
          max-width: 100%;
        }

        /* Each sticker cell — transparent bg, no border box */
        .sc-item {
          position: relative;
          width: clamp(54px, 8.5vw, 100px);
          height: clamp(54px, 8.5vw, 100px);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          transition: transform 0.15s cubic-bezier(0.34,1.56,0.64,1),
                      box-shadow 0.15s;
          /* Subtle bg so stickers are easy to see */
          background: #e8eeff;
          border: 2.5px solid transparent;
        }

        .sc-item:hover {
          transform: scale(1.1);
          box-shadow: 0 4px 14px rgba(129,152,237,0.3);
          border-color: #b3c1ff;
        }

        .sc-item--active {
          border-color: #8198ed;
          border-width: 3px;
          box-shadow: 0 0 0 3px rgba(129,152,237,0.3),
                      0 4px 14px rgba(129,152,237,0.4);
          transform: scale(1.1);
          background: #dde4f8;
        }

        .sc-item img {
          width: 78%;
          height: 78%;
          object-fit: contain;
          pointer-events: none;
          user-select: none;
          filter: drop-shadow(0 1px 3px rgba(0,0,0,0.12));
          transition: transform 0.15s;
        }

        .sc-item--active img {
          transform: scale(1.08);
        }

        /* Checkmark badge */
        .sc-check {
          position: absolute;
          top: -5px; right: -5px;
          width: clamp(14px, 1.8vw, 20px);
          height: clamp(14px, 1.8vw, 20px);
          background: #8198ed;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 5;
          animation: scCheckPop 0.2s cubic-bezier(0.34,1.56,0.64,1) both;
        }

        @keyframes scCheckPop {
          0%   { transform: scale(0); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }

        .sc-check svg {
          width: 60%; height: 60%;
          stroke: #ffffff;
          stroke-width: 2.5;
          fill: none;
        }

        /* None / clear option */
        .sc-item--none {
          background: #f0f2ff;
          border-color: #c8d0f8;
        }

        .sc-item--none:hover {
          border-color: #ed9898;
          box-shadow: 0 4px 14px rgba(237,152,152,0.25);
        }

        .sc-none-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.9rem, 1.8vw, 1.4rem);
          color: #c8b0b0;
          line-height: 1;
          transition: color 0.15s;
        }

        .sc-item--none:hover .sc-none-label {
          color: #ed9898;
        }

        /* Active none = selected (no sticker) */
        .sc-item--none.sc-item--active {
          border-color: #ed9898;
          box-shadow: 0 0 0 3px rgba(237,152,152,0.25),
                      0 4px 14px rgba(237,152,152,0.3);
          background: #fce8e8;
        }

        .sc-item--none.sc-item--active .sc-none-label {
          color: #ed7070;
        }
        @media (max-width: 480px) {
          .sc-grid {
            grid-template-columns: repeat(4, clamp(50px, 18vw, 80px));
            gap: clamp(10px, 3vw, 18px);
          }

          .sc-item {
            width: clamp(50px, 18vw, 80px);
            height: clamp(50px, 18vw, 80px);
          }
        }
      `}</style>

      <div className="sc-root">
        <h2 className="sc-title">Stickers</h2>

        <div className="sc-grid">
          {/* None / clear option — always first */}
          <div
            className={`sc-item sc-item--none${!selectedSticker ? " sc-item--active" : ""}`}
            onClick={() => onStickerSelect(null)}
            title="No sticker"
          >
            <span className="sc-none-label">✕</span>
          </div>

          {STICKERS.map((sticker) => {
            const isActive = selectedSticker === sticker.id;
            return (
              <div
                key={sticker.id}
                className={`sc-item${isActive ? " sc-item--active" : ""}`}
                onClick={() => onStickerSelect(isActive ? null : sticker.id)}
                title={sticker.id}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sticker.src} alt="" />
                {isActive && (
                  <div className="sc-check">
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
    </>
  );
}