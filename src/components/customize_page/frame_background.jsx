"use client";

const FRAME_BACKGROUNDS = [
  { id: "background1",  src: "/assets/frame_backgrounds/background1.png"  },
  { id: "background2",  src: "/assets/frame_backgrounds/background2.png"  },
  { id: "background3",  src: "/assets/frame_backgrounds/background3.png"  },
  { id: "background4",  src: "/assets/frame_backgrounds/background4.png"  },
  { id: "background5",  src: "/assets/frame_backgrounds/background5.png"  },
  { id: "background6",  src: "/assets/frame_backgrounds/background6.png"  },
  { id: "background7",  src: "/assets/frame_backgrounds/background7.png"  },
  { id: "background8",  src: "/assets/frame_backgrounds/background8.png"  },
  { id: "background9",  src: "/assets/frame_backgrounds/background9.png"  },
  { id: "background10", src: "/assets/frame_backgrounds/background10.png" },
];

export function getBgSrc(id) {
  return FRAME_BACKGROUNDS.find((b) => b.id === id)?.src ?? null;
}

export default function FrameBackground({ selectedBg, onBgSelect }) {
  return (
    <>
      <style>{`
        .fb-root {
          display: flex;
          flex-direction: column;
          width: 100%;
        }

        .fb-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.9rem, 2.5vw, 1.6rem);
          color: #8198ed;
          margin: 0 0 clamp(8px, 1.2vw, 14px) 0;
          letter-spacing: 1px;
          text-shadow: 0 3px 0px #c4d0f8;
        }

        .fb-grid {
          display: flex;
          flex-direction: row;
          gap: clamp(12px, 1.8vw, 22px);
          overflow-x: auto;
          overflow-y: hidden;
          padding-bottom: 8px;
          width: 100%;
          scrollbar-width: thin;
          scrollbar-color: #8198ed #d4dcf7;
        }

        .fb-grid::-webkit-scrollbar        { height: 5px; }
        .fb-grid::-webkit-scrollbar-track  { background: #d4dcf7; border-radius: 999px; }
        .fb-grid::-webkit-scrollbar-thumb  { background: #8198ed; border-radius: 999px; }

        .fb-item {
          position: relative;
          width: clamp(66px, 9vw, 116px);
          height: clamp(66px, 9vw, 116px);
          flex-shrink: 0;
          border-radius: 8px;
          border: 2.5px solid #b3c1ff;
          overflow: hidden;
          cursor: pointer;
          background: #dde4f8;
          transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
        }

        .fb-item:hover {
          border-color: #8198ed;
          transform: scale(1.06);
          box-shadow: 0 3px 10px rgba(129, 152, 237, 0.35);
        }

        .fb-item--active {
          border-color: #8198ed;
          border-width: 3px;
          box-shadow: 0 0 0 3px rgba(129, 152, 237, 0.3),
                      0 4px 14px rgba(129, 152, 237, 0.4);
          transform: scale(1.06);
        }

        /* ── None / clear option ── */
        .fb-item--none {
          background: #f0f2ff;
          border-color: #c8d0f8;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .fb-item--none:hover {
          border-color: #ed9898;
          box-shadow: 0 4px 14px rgba(237,152,152,0.25);
        }

        .fb-none-label {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.9rem, 1.8vw, 1.4rem);
          color: #c8b0b0;
          line-height: 1;
          transition: color 0.15s;
        }

        .fb-item--none:hover .fb-none-label { color: #ed9898; }

        .fb-item--none.fb-item--active {
          border-color: #ed9898;
          box-shadow: 0 0 0 3px rgba(237,152,152,0.25),
                      0 4px 14px rgba(237,152,152,0.3);
          background: #fce8e8;
        }

        .fb-item--none.fb-item--active .fb-none-label { color: #ed7070; }

        .fb-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, #dde4f8 0%, #c8d3f5 100%);
          animation: fbShimmer 1.6s ease-in-out infinite;
          z-index: 0;
        }

        @keyframes fbShimmer {
          0%, 100% { opacity: 0.7; }
          50%       { opacity: 1; }
        }

        .fb-check {
          position: absolute;
          top: 4px; right: 4px;
          width: clamp(14px, 1.8vw, 20px);
          height: clamp(14px, 1.8vw, 20px);
          background: #8198ed;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 5;
          animation: fbCheckPop 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes fbCheckPop {
          0%   { transform: scale(0); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }

        .fb-check svg {
          width: 60%; height: 60%;
          stroke: #ffffff;
          stroke-width: 2.5;
          fill: none;
        }
      `}</style>

      <div className="fb-root">
        <h2 className="fb-title">Background</h2>

        <div className="fb-grid">
          {/* None / clear option — always first */}
          <div
            className={`fb-item fb-item--none${!selectedBg ? " fb-item--active" : ""}`}
            onClick={() => onBgSelect(null)}
            title="No background"
          >
            <span className="fb-none-label">✕</span>
          </div>

          {FRAME_BACKGROUNDS.map((bg) => {
            const isActive = selectedBg === bg.id;
            return (
              <div
                key={bg.id}
                className={`fb-item${isActive ? " fb-item--active" : ""}`}
                onClick={() => onBgSelect(isActive ? null : bg.id)}
              >
                <div className="fb-shimmer" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bg.src}
                  alt=""
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    zIndex: 1,
                  }}
                />
                {isActive && (
                  <div className="fb-check">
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