"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import CustomizeWindowComponent from "@/components/customize_page/customize_window_components";

const SPARKLE_SIZES = [60, 75, 90, 107, 85, 70, 95, 80];
const CLOUD_SIZES   = [180, 220, 260, 290, 320, 359, 200, 240];

function r(min, max) { return min + Math.random() * (max - min); }

function generateDecorations() {
  return [
    ...Array.from({ length: 5 }, () => ({
      src: "sparkle_icon.png",
      top:  `${r(0, 100)}vh`,
      left: `${r(-2, 98)}%`,
      size: SPARKLE_SIZES[Math.floor(Math.random() * SPARKLE_SIZES.length)],
      flip: Math.random() > 0.5,
      duration: r(4, 8),
      distance: r(12, 28),
      delay: -r(0, 8),
    })),
    ...Array.from({ length: 10 }, () => ({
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

function CustomizePageInner() {
  const searchParams = useSearchParams();
  const [decorations, setDecorations] = useState([]);

  // Parse layout + photos from URL params (passed from camera or upload flow)
  const layoutId     = searchParams.get("layout") || "2x6-4";
  const layoutCols   = parseInt(searchParams.get("cols") || "1");
  const layoutPhotos = parseInt(searchParams.get("photos") || "4");

  const layout = { id: layoutId, cols: layoutCols, photos: layoutPhotos };

  useEffect(() => {
    setDecorations(generateDecorations());
  }, []);

  return (
    <>
      <style>{`
        .cust-page {
          position: fixed;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }

        @media (max-width: 768px) {
          .cust-page {
            position: relative;
            inset: auto;
            min-height: 100dvh;
            width: 100%;
            overflow-x: hidden;
            overflow-y: visible;
            justify-content: flex-start;
          }
        }

        @keyframes custPagePopIn {
          0%   { opacity: 0; transform: scale(0.92); }
          60%  { opacity: 1; transform: scale(1.03); }
          100% { opacity: 1; transform: scale(1); }
        }

        .cust-deco-layer {
          position: fixed;
          top: 0; left: 0;
          width: 100%; height: 100%;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .cust-deco {
          position: absolute;
          pointer-events: none;
          user-select: none;
          object-fit: contain;
        }

        @keyframes custDecoFloatY {
          0%   { transform: translateY(0); }
          50%  { transform: translateY(var(--dist)); }
          100% { transform: translateY(0); }
        }
        @keyframes custDecoFloatYFlip {
          0%   { transform: scaleX(-1) translateY(0); }
          50%  { transform: scaleX(-1) translateY(var(--dist)); }
          100% { transform: scaleX(-1) translateY(0); }
        }
        img.cust-deco.cust-deco-animated {
          animation-name: custDecoFloatY;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          animation-fill-mode: both;
        }
        img.cust-deco.cust-deco-animated.flipped { animation-name: custDecoFloatYFlip; }

        @media (max-width: 640px) {
          .cust-deco { opacity: 0.4; }
        }

        .cust-content-layer {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(8px, 1.5vw, 16px);
          box-sizing: border-box;
          animation: custPagePopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        .cust-content-wrapper {
          display: flex;
          flex-direction: row;
          align-items: flex-start;
          gap: clamp(12px, 2vw, 24px);
          width: 100%;
          max-width: none;
        }

        @media (max-width: 768px) {
          .cust-content-layer {
            height: auto;
            padding: 0;
            align-items: stretch;
          }

          .cust-content-wrapper {
            flex-direction: column;
            align-items: center;
            overflow: visible;
            max-height: none;
            padding-bottom: 0;
          }
        }
      `}</style>

      <main className="cust-page">
        {/* Floating decorations — identical to camera page */}
        <div className="cust-deco-layer">
          {decorations.map((d, i) => (
            <Image
              key={i}
              src={`/assets/icons/${d.src}`}
              alt=""
              width={d.size}
              height={d.size}
              className={`cust-deco cust-deco-animated${d.flip ? " flipped" : ""}`}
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

        <div className="cust-content-layer">
          <div className="cust-content-wrapper">
            <CustomizeWindowComponent layout={layout} />
          </div>
        </div>
      </main>
    </>
  );
}

export default function CustomizePage() {
  return (
    <Suspense fallback={null}>
      <CustomizePageInner />
    </Suspense>
  );
}