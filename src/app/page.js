"use client";

import Image from "next/image";
import WindowComponents from "@/components/landing_page/window_components";

const decorations = [
  { src: "sparkle_icon.png", top: "4%",  left: "8%",   size: 90, flip: false },
  { src: "sparkle_icon.png", top: "10%", left: "55%",  size: 107, flip: false },
  { src: "sparkle_icon.png", top: "18%", left: "88%",  size: 94, flip: true  },
  { src: "sparkle_icon.png", top: "35%", left: "3%",   size: 81, flip: true  },
  { src: "sparkle_icon.png", top: "50%", left: "72%",  size: 76, flip: false },
  { src: "sparkle_icon.png", top: "62%", left: "20%",  size: 109, flip: true  },
  { src: "sparkle_icon.png", top: "75%", left: "92%",  size: 101, flip: false },
  { src: "sparkle_icon.png", top: "88%", left: "45%",  size: 84, flip: true  },
  { src: "sparkle_icon.png", top: "92%", left: "-1%",  size: 99, flip: false },
  { src: "sparkle_icon.png", top: "28%", left: "40%",  size: 91, flip: false },

  { src: "pixel_cloud_icon.png", top: "-3%", left: "2%",   size: 359, flip: false },
  { src: "pixel_cloud_icon.png", top: "5%",  left: "68%",  size: 289, flip: true  },
  { src: "pixel_cloud_icon.png", top: "22%", left: "-4%",  size: 263, flip: false },
  { src: "pixel_cloud_icon.png", top: "40%", left: "85%",  size: 207, flip: true  },
  { src: "pixel_cloud_icon.png", top: "58%", left: "30%",  size: 289, flip: false },
  { src: "pixel_cloud_icon.png", top: "70%", left: "-3%",  size: 289, flip: true  },
  { src: "pixel_cloud_icon.png", top: "80%", left: "70%",  size: 139, flip: false },
  { src: "pixel_cloud_icon.png", top: "95%", left: "15%",  size: 229, flip: true  },
];

export default function LandingPage() {
  return (
    <>
      <style>{`
        .landing {
          position: relative;
          min-height: 100vh;
          background: linear-gradient(to bottom, #eaf4ff 0%, #91b5ff 100%);
          overflow-x: hidden;
          overflow-y: auto;
          scrollbar-width: none;
        }
        .landing::-webkit-scrollbar { display: none; }

        .title {
          position: relative;
          z-index: 1;
          text-align: center;
          width: 100%;
          padding-top: 48px;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(2rem, 6vw, 4.5rem);
          color: #5b7fcb;
          text-shadow: 0 6px 0px #a8c4f0, 0 10px 18px rgba(100,140,220,0.35);
          letter-spacing: 4px;
          margin: 0 0 40px 0;
        }

        .windows-wrapper {
          position: relative;
          z-index: 2;
          width: 100%;
          display: flex;
          justify-content: center;
          padding: 0 5vw;
          box-sizing: border-box;
        }

        .deco {
          position: absolute;
          pointer-events: none;
          user-select: none;
          object-fit: contain;
        }
      `}</style>

      <main className="landing">
        <h1 className="title">OmoideCam</h1>

        <div className="windows-wrapper">
          <WindowComponents />
        </div>

        {decorations.map((d, i) => (
          <Image
            key={i}
            src={`/assets/icons/${d.src}`}
            alt=""
            width={d.size}
            height={d.size}
            className="deco"
            style={{
              top: d.top,
              left: d.left,
              width: d.size,
              height: d.size,
              transform: d.flip ? "scaleX(-1)" : "none",
            }}
          />
        ))}
      </main>
    </>
  );
}