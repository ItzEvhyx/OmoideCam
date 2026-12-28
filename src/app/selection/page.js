"use client";

import { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import SelectionWindowComponents from "@/components/selection_page/selection_window_components";

const SPARKLE_SIZES = [60, 75, 90, 107, 85, 70, 95, 80];
const CLOUD_SIZES   = [180, 220, 260, 290, 320, 359, 200, 240];

function r(min, max) { return min + Math.random() * (max - min); }

function generateDecorations() {
  return [
    ...Array.from({ length: 10 }, () => ({
      src: "sparkle_icon.png",
      top:  `${r(0, 100)}vh`,
      left: `${r(-2, 98)}%`,
      size: SPARKLE_SIZES[Math.floor(Math.random() * SPARKLE_SIZES.length)],
      flip: Math.random() > 0.5,
      duration: r(4, 8),
      distance: r(12, 28),
      delay: -r(0, 8),
    })),
    ...Array.from({ length: 5 }, () => ({
      src: "pixel_cloud_icon.png",
      top:  `${r(0, 100)}vh`,
      left: `${r(-4, 98)}%`,
      size: CLOUD_SIZES[Math.floor(Math.random() * CLOUD_SIZES.length)],
      flip: Math.random() > 0.5,
      duration: r(6, 14),
      distance: r(40, 110),
      delay: -r(0, 14),
    })),
  ];
}

export default function SelectionPage() {
  const [decorations, setDecorations] = useState([]);

  useEffect(() => {
    setDecorations(generateDecorations());
  }, []);

  return (
    <>
      <style>{`
        /* ── Page: natural flow so tall content scrolls instead of clipping ── */
        .sel-page {
          position: relative;
          min-height: 100vh;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          /* Don't use justify-content:center here — it pushes content off the
             top when the child is taller than the viewport */
          overflow-x: hidden;
        }

        @keyframes pagePopIn {
          0%   { opacity: 0; transform: scale(0.92); }
          60%  { opacity: 1; transform: scale(1.03); }
          100% { opacity: 1; transform: scale(1); }
        }

        /* Deco layer stays fixed so it always fills the screen */
        .sel-deco-layer {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .sel-deco {
          position: absolute;
          pointer-events: none;
          user-select: none;
          object-fit: contain;
        }

        @keyframes selDecoFloatY {
          0%   { transform: translateY(0); }
          50%  { transform: translateY(var(--dist)); }
          100% { transform: translateY(0); }
        }
        @keyframes selDecoFloatYFlip {
          0%   { transform: scaleX(-1) translateY(0); }
          50%  { transform: scaleX(-1) translateY(var(--dist)); }
          100% { transform: scaleX(-1) translateY(0); }
        }
        img.sel-deco.sel-deco-animated {
          animation-name: selDecoFloatY;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          animation-fill-mode: both;
        }
        img.sel-deco.sel-deco-animated.flipped { animation-name: selDecoFloatYFlip; }

        @media (max-width: 640px) {
          .sel-deco { opacity: 0.4; }
        }

        /* Content layer scrolls with the page */
        .sel-content-layer {
          position: relative;
          z-index: 1;
          width: 100%;
          /* Vertical padding so content never touches the viewport edge */
          padding: clamp(32px, 5vh, 64px) 0 clamp(40px, 6vh, 80px);
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          align-items: center;
          animation: pagePopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        .sel-title {
          text-align: center;
          width: 100%;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1.2rem, 6vw, 4.5rem);
          color: #5b7fcb;
          text-shadow: 0 6px 0px #a8c4f0, 0 10px 18px rgba(100,140,220,0.35);
          letter-spacing: 4px;
          margin: 0 0 32px 0;
          padding: 0;
        }

        .sel-windows-wrapper {
          width: 100%;
          display: flex;
          justify-content: center;
          padding: 0 4vw;
          box-sizing: border-box;
        }

        @media (max-width: 640px) {
          .sel-title {
            font-size: clamp(1rem, 8vw, 2rem);
            letter-spacing: 2px;
            margin: 0 0 20px 0;
          }
        }
      `}</style>

      <main className="sel-page">
        {/* Fixed decorations layer */}
        <div className="sel-deco-layer">
          {decorations.map((d, i) => (
            <Image
              key={i}
              src={`/assets/icons/${d.src}`}
              alt=""
              width={d.size}
              height={d.size}
              className={`sel-deco sel-deco-animated${d.flip ? " flipped" : ""}`}
              style={Object.assign({
                top: d.top,
                left: d.left,
                width: d.size,
                height: d.size,
                animationDuration: `${d.duration}s`,
                animationDelay: `${d.delay}s`,
              }, { "--dist": `-${d.distance}px` })}
            />
          ))}
        </div>

        <div className="sel-content-layer">
          <h1 className="sel-title">Select</h1>
          <div className="sel-windows-wrapper">
            <Suspense fallback={null}>
              <SelectionWindowComponents />
            </Suspense>
          </div>
        </div>
      </main>
    </>
  );
}