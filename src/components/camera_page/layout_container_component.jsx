"use client";

import Image from "next/image";

export default function LayoutContainerComponent({ layout, photos }) {
  const totalPhotos = layout.photos;
  const cols        = layout.cols;
  const perCol      = totalPhotos / cols;

  // Build slots — filled with photo or empty
  const slots = Array.from({ length: totalPhotos }, (_, i) => photos[i] || null);

  return (
    <>
      <style>{`
        .lc-window {
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100, 120, 190, 0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
          /* Width adapts to layout type */
          width: ${cols === 2 ? "clamp(180px, 22vw, 300px)" : "clamp(130px, 14vw, 200px)"};
        }

        .lc-titlebar {
          background: #8198ed;
          padding: 8px 12px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ed;
          flex-shrink: 0;
        }

        .lc-titlebar-title {
          font-size: clamp(0.4rem, 1.6vw, 0.9rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .lc-titlebar-buttons { display: flex; gap: 4px; }

        .lc-btn-win {
          width: clamp(20px, 2.5vw, 30px);
          height: clamp(20px, 2.5vw, 30px);
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #8198ed;
          font-size: clamp(0.28rem, 0.6vw, 0.45rem);
          cursor: default;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 4px;
          font-family: 'Press Start 2P', monospace;
          padding: 0;
          flex-shrink: 0;
        }

        .lc-body {
          background: #EFEFFF;
          padding: clamp(6px, 1vw, 12px);
          display: flex;
          flex-direction: column;
          gap: 8px;
          flex: 1;
        }

        .lc-strip-label {
          font-size: clamp(0.25rem, 0.7vw, 0.42rem);
          color: #8792C4;
          letter-spacing: 1px;
          text-align: center;
        }

        /* The actual strip preview */
        .lc-strip {
          background: #ffffff;
          box-shadow: 0 3px 12px rgba(100,120,190,0.15);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          margin: 0 auto;
          width: 100%;
        }

        .lc-strip-top {
          height: clamp(4px, 0.6vw, 8px);
          background: #ffffff;
          flex-shrink: 0;
        }

        .lc-strip-grid {
          display: grid;
          gap: clamp(3px, 0.5vw, 6px);
          background: #e0e4f0;
          margin: 0 clamp(4px, 0.6vw, 8px);
        }

        .lc-slot {
          position: relative;
          width: 100%;
          aspect-ratio: 3 / 2;
          background: #e8eaf6;
          overflow: hidden;
        }

        /* Empty slot pulse animation */
        .lc-slot--empty {
          animation: slotPulse 2s ease-in-out infinite;
        }

        @keyframes slotPulse {
          0%, 100% { background: #e8eaf6; }
          50%       { background: #d8dcf0; }
        }

        /* Filled slot pop-in */
        .lc-slot--filled {
          animation: slotFill 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes slotFill {
          0%   { transform: scale(0.85); opacity: 0.5; }
          100% { transform: scale(1);    opacity: 1; }
        }

        .lc-slot-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transform: scaleX(-1); /* match mirrored camera */
        }

        /* Empty slot number indicator */
        .lc-slot-num {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.4rem, 1.2vw, 0.7rem);
          color: #b0b8d8;
        }

        .lc-strip-footer {
          height: clamp(14px, 2.2vw, 24px);
          background: #ffffff;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .lc-strip-footer-text {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.15rem, 0.5vw, 0.3rem);
          color: #8198ed;
          letter-spacing: 1px;
          white-space: nowrap;
        }

        /* Progress indicator */
        .lc-progress {
          display: flex;
          flex-direction: row;
          gap: 4px;
          justify-content: center;
          align-items: center;
          flex-shrink: 0;
        }

        .lc-progress-dot {
          width: clamp(5px, 0.7vw, 8px);
          height: clamp(5px, 0.7vw, 8px);
          border-radius: 50%;
          background: #c8d0f0;
          transition: background 0.2s, transform 0.2s;
        }

        .lc-progress-dot--filled {
          background: #8198ed;
          transform: scale(1.2);
        }
      `}</style>

      <div className="lc-window">
        <div className="lc-titlebar">
          <span className="lc-titlebar-title">Layout</span>
          <div className="lc-titlebar-buttons">
            <button className="lc-btn-win">-</button>
            <button className="lc-btn-win">[ ]</button>
            <button className="lc-btn-win">x</button>
          </div>
        </div>

        <div className="lc-body">
          <p className="lc-strip-label">{layout.label} · {totalPhotos} PHOTO</p>

          {/* Strip */}
          <div className="lc-strip">
            <div className="lc-strip-top" />

            <div
              className="lc-strip-grid"
              style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
            >
              {slots.map((photo, i) => (
                <div
                  key={i}
                  className={`lc-slot ${photo ? "lc-slot--filled" : "lc-slot--empty"}`}
                >
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo}
                      alt={`Photo ${i + 1}`}
                      className="lc-slot-img"
                    />
                  ) : (
                    <span className="lc-slot-num">{i + 1}</span>
                  )}
                </div>
              ))}
            </div>

            <div className="lc-strip-footer">
              <span className="lc-strip-footer-text">OmoideCam</span>
            </div>
          </div>

          {/* Progress dots */}
          <div className="lc-progress">
            {slots.map((photo, i) => (
              <div
                key={i}
                className={`lc-progress-dot ${photo ? "lc-progress-dot--filled" : ""}`}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}