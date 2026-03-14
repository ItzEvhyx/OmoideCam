"use client";

import Image from "next/image";

function WindowFrame({ title, label, imageSrc, style, widthScale = 1, heightScale = 1 }) {
  return (
    <div className="window" style={{
      ...style,
      width: `clamp(${Math.round(140 * widthScale)}px, ${40 * widthScale}vw, ${Math.round(500 * widthScale)}px)`,
    }}>
      <div className="titlebar">
        <span className="titlebar-title">{title}</span>
        <div className="titlebar-buttons">
          <button className="btn-win">-</button>
          <button className="btn-win">[ ]</button>
          <button className="btn-win btn-close">x</button>
        </div>
      </div>

      <div className="window-body">
        <div className="scrollbar-track">
          <div className="scrollbar-arrow">▲</div>
          <div className="scrollbar-thumb" />
          <div className="scrollbar-arrow">▼</div>
        </div>
        <div className="content-area">
          <p className="win-label">{label}</p>
          <div className="img-wrapper" style={{ aspectRatio: `${16} / ${10 * heightScale}` }}>
            <Image src={imageSrc} alt={title} fill style={{ objectFit: "cover" }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WindowComponents() {
  return (
    <>
      <style>{`
        .windows-outer {
          width: 100%;
          display: flex;
          justify-content: center;
          align-items: flex-start;
        }

        .windows-stack {
          position: relative;
          width: clamp(300px, 70vw, 900px);
          height: clamp(300px, 48vw, 680px);
        }

        @media (max-width: 640px) {
          .windows-stack {
            height: clamp(280px, 110vw, 500px);
          }
        }

        .window {
          position: absolute;
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100, 120, 190, 0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: hidden;
        }

        .titlebar {
          background: #8198ed;
          padding: 8px 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ED;
        }

        .titlebar-title {
          font-size: clamp(0.4rem, 1.8vw, 1.1rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .titlebar-buttons { display: flex; gap: 4px; }

        .btn-win {
          width: clamp(22px, 3vw, 36px);
          height: clamp(22px, 3vw, 36px);
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #8198ed;
          font-size: clamp(0.35rem, 0.8vw, 0.6rem);
          cursor: default;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 4px;
          font-family: 'Press Start 2P', monospace;
          padding: 0;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .btn-close { color: #8198ED; }

        .window-body {
          display: flex;
          flex-direction: row;
          align-items: stretch;
          padding: 6px 6px 8px 6px;
          gap: 5px;
          background: #EFEFFF;
        }

        .scrollbar-track {
          width: clamp(10px, 1.5vw, 16px);
          flex-shrink: 0;
          background: #b3c1ff;
          border: 1.5px solid #8198ED;
          border-radius: 4px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          padding: 3px 0;
        }

        .scrollbar-arrow {
          font-size: 0.35rem;
          color: #ffffff;
          cursor: default;
          line-height: 1;
        }

        .scrollbar-thumb {
          width: clamp(6px, 1vw, 10px);
          height: 20px;
          background: #ffffff;
          border: 1.5px solid #FFFFFF;
          border-radius: 3px;
        }

        .content-area {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .win-label {
          font-size: clamp(0.3rem, 1vw, 0.6rem);
          color: #8198ed;
          margin: 0;
          padding: 0 2px;
          letter-spacing: 1px;
        }

        .img-wrapper {
          position: relative;
          width: 100%;
          border-radius: 4px;
          overflow: hidden;
          border: 2px solid #a8b8e0;
        }

        /* ── Start button ── */
        .start-btn-wrapper {
          position: fixed;
          top: 20%;
          left: 50%;
          transform: translate(-50%, -50%);
          z-index: 20;
          /* white border wrapper — clip-path cuts off border on the button itself
             so we use a white padded wrapper behind it instead */
          background: #ffffff;
          clip-path: polygon(
            8px 0%, calc(100% - 8px) 0%,
            100% 8px, 100% calc(100% - 8px),
            calc(100% - 8px) 100%, 8px 100%,
            0% calc(100% - 8px), 0% 8px
          );
          padding: 3px;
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
          box-shadow:
            4px 4px 0px #5b6fbc,
            8px 8px 0px rgba(91, 111, 188, 0.3);
          transition: transform 0.08s, box-shadow 0.08s;
        }

        .start-btn:hover {
          background: #7088e0;
          transform: translate(-1px, -1px);
          box-shadow:
            5px 5px 0px #5b6fbc,
            10px 10px 0px rgba(91, 111, 188, 0.3);
        }

        .start-btn:active {
          transform: translate(3px, 3px);
          box-shadow: 1px 1px 0px #5b6fbc;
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

      <div className="windows-outer">
        <div className="windows-stack">
          <WindowFrame
            title="My Memories"
            label="December..."
            imageSrc="/assets/images/memories_img.png"
            style={{ top: 0, left: 0, zIndex: 1 }}
            widthScale={1}
            heightScale={1}
          />
          <WindowFrame
            title="My Travels"
            label="January..."
            imageSrc="/assets/images/travels_img.png"
            style={{ top: "clamp(40px, 9vw, 110px)", left: "clamp(80px, 20vw, 350px)", zIndex: 2 }}
            widthScale={1.5}
            heightScale={1}
          />
          <WindowFrame
            title="Work..."
            label="March..."
            imageSrc="/assets/images/work_img.png"
            style={{ top: "clamp(80px, 18vw, 220px)", left: "clamp(40px, 10vw, 125px)", zIndex: 3 }}
            widthScale={0.833}
            heightScale={2.2}
          />
        </div>
      </div>

      {/* ↕ Change top: 20% on .start-btn-wrapper to adjust vertical position */}
      <div className="start-btn-wrapper">
        <button className="start-btn">
          <img
            src="/assets/icons/pixel_cam_icon.png"
            alt="Start"
            className="start-icon"
          />
          Start
        </button>
      </div>
    </>
  );
}