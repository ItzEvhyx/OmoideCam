"use client";

import Image from "next/image";

function WindowFrame({ title, label, imageSrc, style, widthScale = 1, heightScale = 1 }) {
  return (
    <div className="window" style={{
      ...style,
      width: `clamp(${Math.round(260 * widthScale)}px, ${40 * widthScale}vw, ${Math.round(500 * widthScale)}px)`,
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
          <div className="img-wrapper" style={{
            aspectRatio: `${16} / ${10 * heightScale}`,
          }}>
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
          width: clamp(400px, 70vw, 900px);
          height: clamp(560px, 75vw, 950px);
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
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ED;
        }

        .titlebar-title {
          font-size: clamp(0.75rem, 1.8vw, 1.1rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .titlebar-buttons {
          display: flex;
          gap: 6px;
        }

        .btn-win {
          width: 36px;
          height: 36px;
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #8198ed;
          font-size: 0.6rem;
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
          padding: 8px 8px 10px 8px;
          gap: 7px;
          background: #EFEFFF;
        }

        .scrollbar-track {
          width: 16px;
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
          font-size: 0.4rem;
          color: #ffffff;
          cursor: default;
          line-height: 1;
        }

        .scrollbar-thumb {
          width: 10px;
          height: 30px;
          background: #ffffff;
          border: 1.5px solid #FFFFFF;
          border-radius: 3px;
        }

        .content-area {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }

        .win-label {
          font-size: clamp(0.42rem, 1vw, 0.6rem);
          color: #8198ed;
          margin: 0;
          padding: 0 2px;
          letter-spacing: 1px;
        }

        .img-wrapper {
          position: relative;
          width: 100%;
          border-radius: 6px;
          overflow: hidden;
          border: 2px solid #a8b8e0;
        }
      `}</style>

      <div className="windows-outer">
        <div className="windows-stack">

          {/* Memories — base size */}
          <WindowFrame
            title="My Memories"
            label="December..."
            imageSrc="/assets/images/memories_img.png"
            style={{ top: 0, left: 0, zIndex: 1 }}
            widthScale={1}
            heightScale={1}
          />

          {/* Travels — 1.5x wider */}
          <WindowFrame
            title="My Travels"
            label="January..."
            imageSrc="/assets/images/travels_img.png"
            style={{ top: "clamp(55px, 9vw, 110px)", left: "clamp(130px, 20vw, 350px)", zIndex: 2 }}
            widthScale={1.5}
            heightScale={1}
          />

          {/* Work — taller, narrower */}
          <WindowFrame
            title="Work..."
            label="March..."
            imageSrc="/assets/images/work_img.png"
            style={{ top: "clamp(110px, 18vw, 220px)", left: "clamp(65px, 10vw, 125px)", zIndex: 3 }}
            widthScale={0.833}
            heightScale={2.2}
          />

        </div>
      </div>
    </>
  );
}