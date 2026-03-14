"use client";

import { useState, useCallback, useRef } from "react";
import Image from "next/image";
import NavBar from "@/components/landing_page/navbar_component";
import WindowComponents from "@/components/landing_page/window_components";
import DescriptionComponent from "@/components/landing_page/description_component";
import DevInfoComponent from "@/components/landing_page/devinfo_component";
import TutorialComponent from "@/components/landing_page/tutorial_component";

const SPARKLE_SIZES = [60, 75, 90, 107, 85, 70, 95, 80];
const CLOUD_SIZES   = [180, 220, 260, 290, 320, 359, 200, 240];

// Each cloud gets a unique animation: duration, distance, and phase offset
function randomCloud(i) {
  const duration  = 6 + Math.random() * 8;        // 6–14s per cycle
  const distance  = 40 + Math.random() * 80;      // 40–120px vertical travel
  const delay     = -(Math.random() * duration);  // stagger so they don't all move together
  return {
    src: "pixel_cloud_icon.png",
    top:  `${Math.random() * 95 - 3}%`,
    left: `${Math.random() * 100 - 4}%`,
    size: CLOUD_SIZES[Math.floor(Math.random() * CLOUD_SIZES.length)],
    flip: Math.random() > 0.5,
    duration,
    distance,
    delay,
  };
}

function randomSparkle() {
  return {
    src: "sparkle_icon.png",
    top:  `${Math.random() * 95}%`,
    left: `${Math.random() * 98 - 2}%`,
    size: SPARKLE_SIZES[Math.floor(Math.random() * SPARKLE_SIZES.length)],
    flip: Math.random() > 0.5,
    duration: 4 + Math.random() * 4,   // subtle float for sparkles
    distance: 12 + Math.random() * 20,
    delay: -(Math.random() * 6),
  };
}

// Generated once — never changes between tab switches
const DECORATIONS = [
  ...Array.from({ length: 10 }, () => randomSparkle()),
  ...Array.from({ length: 8 },  (_, i) => randomCloud(i)),
];

export default function LandingPage() {
  const [activeTab, setActiveTab] = useState("Home");
  const [visible, setVisible]     = useState(true);

  const handleTabChange = useCallback((tab) => {
    if (tab === activeTab) return;
    setVisible(false);
    setTimeout(() => {
      setActiveTab(tab);
      setVisible(true);
    }, 220);
  }, [activeTab]);

  return (
    <>
      <style>{`
        .landing {
          position: relative;
          min-height: 100vh;
          scrollbar-width: none;
        }
        .landing::-webkit-scrollbar { display: none; }

        .deco-layer {
          position: absolute;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          /* allow clouds to drift outside the page edges */
          overflow: visible;
        }

        .deco {
          position: absolute;
          pointer-events: none;
          user-select: none;
          object-fit: contain;
        }

        @keyframes floatY {
          0%   { transform: translateY(0); }
          50%  { transform: translateY(var(--dist)); }
          100% { transform: translateY(0); }
        }

        @keyframes floatYFlip {
          0%   { transform: scaleX(-1) translateY(0); }
          50%  { transform: scaleX(-1) translateY(var(--dist)); }
          100% { transform: scaleX(-1) translateY(0); }
        }

        .deco-animated {
          animation-name: floatY;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          animation-fill-mode: both;
        }

        .deco-animated.flipped {
          animation-name: floatYFlip;
        }

        @media (max-width: 640px) {
          .deco { opacity: 0.4; }
        }

        .content-layer {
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
          margin: 0 0 32px 0;
        }

        .tab-content {
          transition: opacity 0.22s ease, transform 0.22s ease;
        }

        .tab-content.hidden {
          opacity: 0;
          transform: translateY(8px);
        }

        .tab-content.shown {
          opacity: 1;
          transform: translateY(0);
        }

        .windows-wrapper {
          width: 100%;
          display: flex;
          justify-content: center;
          padding: 0 4vw;
          box-sizing: border-box;
        }

        .info-row {
          width: 100%;
          display: flex;
          flex-direction: row;
          justify-content: center;
          align-items: flex-start;
          gap: 20px;
          padding: 24px 5vw 60px 5vw;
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
            padding: 20px 4vw 40px 4vw;
          }
        }
      `}</style>

      <main className="landing">

        {/* Decorations — fixed positions, animated independently */}
        <div className="deco-layer">
          {DECORATIONS.map((d, i) => (
            <Image
              key={i}
              src={`/assets/icons/${d.src}`}
              alt=""
              width={d.size}
              height={d.size}
              className={`deco deco-animated${d.flip ? " flipped" : ""}`}
              style={{
                top: d.top,
                left: d.left,
                width: d.size,
                height: d.size,
                "--dist": `-${d.distance}px`,
                animationDuration: `${d.duration}s`,
                animationDelay: `${d.delay}s`,
              }}
            />
          ))}
        </div>

        {/* Content */}
        <div className="content-layer">
          <h1 className="title">OmoideCam</h1>

          <NavBar active={activeTab} onChange={handleTabChange} />

          <div className={`tab-content ${visible ? "shown" : "hidden"}`}>

            {activeTab === "Home" && (
              <div className="windows-wrapper">
                <WindowComponents />
              </div>
            )}

            {activeTab === "How to use" && (
              <TutorialComponent />
            )}

            {activeTab === "About" && (
              <div className="info-row">
                <DescriptionComponent />
                <DevInfoComponent />
              </div>
            )}

          </div>
        </div>

      </main>
    </>
  );
}