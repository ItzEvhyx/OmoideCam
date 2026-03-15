"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import WindowComponents from "@/components/landing_page/window_components";
import DescriptionComponent from "../components/landing_page/description_component";
import DevInfoComponent from "@/components/landing_page/devinfo_component";
import TutorialComponent from "@/components/landing_page/tutorial_component";

const SPARKLE_SIZES = [60, 75, 90, 107, 85, 70, 95, 80];
const CLOUD_SIZES   = [180, 220, 260, 290, 320, 359, 200, 240];

function r(min, max) { return min + Math.random() * (max - min); }

function generateDecorations() {
  return [
    ...Array.from({ length: 28 }, () => ({
      src: "sparkle_icon.png",
      top:  `${r(0, 290)}vh`,
      left: `${r(-2, 98)}%`,
      size: SPARKLE_SIZES[Math.floor(Math.random() * SPARKLE_SIZES.length)],
      flip: Math.random() > 0.5,
      duration: r(4, 8),
      distance: r(12, 28),
      delay: -r(0, 8),
    })),
    ...Array.from({ length: 22 }, () => ({
      src: "pixel_cloud_icon.png",
      top:  `${r(0, 290)}vh`,
      left: `${r(-4, 98)}%`,
      size: CLOUD_SIZES[Math.floor(Math.random() * CLOUD_SIZES.length)],
      flip: Math.random() > 0.5,
      duration: r(6, 14),
      distance: r(40, 110),
      delay: -r(0, 14),
    })),
  ];
}

export default function LandingPage() {
  const router = useRouter();
  const [decorations, setDecorations] = useState([]);

  useEffect(() => {
    setDecorations(generateDecorations());
  }, []);

  return (
    <>
      <style>{`
        .landing {
          position: relative;
          scrollbar-width: none;
        }
        .landing::-webkit-scrollbar { display: none; }

        .deco-layer {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .deco {
          position: absolute;
          pointer-events: none;
          user-select: none;
          object-fit: contain;
        }

        @keyframes decoFloatY {
          0%   { transform: translateY(0); }
          50%  { transform: translateY(var(--dist)); }
          100% { transform: translateY(0); }
        }
        @keyframes decoFloatYFlip {
          0%   { transform: scaleX(-1) translateY(0); }
          50%  { transform: scaleX(-1) translateY(var(--dist)); }
          100% { transform: scaleX(-1) translateY(0); }
        }
        img.deco.deco-animated {
          animation-name: decoFloatY;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          animation-fill-mode: both;
        }
        img.deco.deco-animated.flipped { animation-name: decoFloatYFlip; }

        @media (max-width: 640px) {
          .deco { opacity: 0.4; }
        }

        @keyframes pagePopIn {
          0%   { opacity: 0; transform: scale(0.92); }
          60%  { opacity: 1; transform: scale(1.03); }
          100% { opacity: 1; transform: scale(1); }
        }

        .content-layer {
          animation: pagePopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          position: relative;
          z-index: 1;
        }

        .title {
          text-align: center;
          width: 100%;
          padding-top: 48px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(1.2rem, 6vw, 4.5rem);
          color: #5b7fcb;
          text-shadow: 0 6px 0px #a8c4f0, 0 10px 18px rgba(100,140,220,0.35);
          letter-spacing: 4px;
          margin: 0 0 40px 0;
        }

        .windows-wrapper {
          position: relative;
          width: 100%;
          display: flex;
          justify-content: center;
          padding: 0 4vw 60px 4vw;
          box-sizing: border-box;
        }

        .info-row {
          width: 100%;
          display: flex;
          flex-direction: row;
          justify-content: center;
          align-items: flex-start;
          gap: 20px;
          padding: 0 5vw 60px 5vw;
          box-sizing: border-box;
        }

        @media (max-width: 640px) {
          .title {
            font-size: clamp(1rem, 8vw, 2rem);
            letter-spacing: 2px;
            padding-top: 32px;
            margin: 0 0 24px 0;
          }
          .info-row {
            flex-direction: column;
            align-items: stretch;
            gap: 16px;
            padding: 0 4vw 40px 4vw;
          }
        }

        /* ── Start button — absolutely centered over the windows-wrapper ── */
        .start-btn-portal {
          position: absolute;
          top: 20%;
          left: 50%;
          transform: translate(-50%, -50%);
          z-index: 9999;
          background: #ffffff;
          clip-path: polygon(
            8px 0%, calc(100% - 8px) 0%,
            100% 8px, 100% calc(100% - 8px),
            calc(100% - 8px) 100%, 8px 100%,
            0% calc(100% - 8px), 0% 8px
          );
          padding: 7px;
          pointer-events: auto;
        }

        @keyframes btnPop {
          0%   { transform: translate(-50%, -50%) scale(1); }
          40%  { transform: translate(-50%, -50%) scale(0.88); }
          70%  { transform: translate(-50%, -50%) scale(1.12); }
          100% { transform: translate(-50%, -50%) scale(1); }
        }

        .start-btn-portal:active {
          animation: btnPop 0.25s ease-out forwards;
        }

        .start-btn {
          display: flex;
          align-items: center;
          gap: clamp(8px, 1.5vw, 14px);
          background: #8198ed;
          border: none;
          cursor: pointer;
          padding: clamp(10px, 1.8vw, 16px) clamp(18px, 3vw, 32px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #ffffff;
          letter-spacing: 2px;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%,
            100% 6px, 100% calc(100% - 6px),
            calc(100% - 6px) 100%, 6px 100%,
            0% calc(100% - 6px), 0% 6px
          );
          box-shadow: 4px 4px 0px #5b6fbc, 8px 8px 0px rgba(91,111,188,0.3);
          transition: background 0.08s, box-shadow 0.08s;
        }

        .start-btn:hover {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow: 5px 5px 0px #5b6fbc, 10px 10px 0px rgba(91,111,188,0.3);
        }

        .start-icon {
          display: block;
          flex-shrink: 0;
          image-rendering: pixelated;
          width: clamp(28px, 4vw, 52px);
          height: clamp(28px, 4vw, 52px);
          object-fit: contain;
        }
      `}</style>

      <main className="landing">
        <div className="deco-layer">
          {decorations.map((d, i) => (
            <Image
              key={i}
              src={`/assets/icons/${d.src}`}
              alt=""
              width={d.size}
              height={d.size}
              className={`deco deco-animated${d.flip ? " flipped" : ""}`}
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

        <div className="content-layer">
          <h1 className="title">OmoideCam</h1>

          <div className="windows-wrapper">
            <div className="start-btn-portal">
              <button className="start-btn" onClick={() => router.push("/selection")}>
                <img src="/assets/icons/pixel_cam_icon.png" alt="Start" className="start-icon" />
                Start
              </button>
            </div>
            <WindowComponents />
          </div>

          <div className="info-row">
            <DescriptionComponent />
            <DevInfoComponent />
          </div>

          <TutorialComponent />
        </div>
      </main>
    </>
  );
}