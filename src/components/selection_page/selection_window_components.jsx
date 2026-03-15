"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import StripLayout from "@/components/selection_page/strip_layout";

function SelectionWindow({ title, icon, iconAlt, heading, description, onClick }) {
  return (
    <div className="sel-window" onClick={onClick}>
      <div className="sel-titlebar">
        <span className="sel-titlebar-title">{title}</span>
        <div className="sel-titlebar-buttons">
          <button className="sel-btn-win">-</button>
          <button className="sel-btn-win">[ ]</button>
          <button className="sel-btn-win">x</button>
        </div>
      </div>

      <div className="sel-window-body">
        <div className="sel-scrollbar-track">
          <div className="sel-scrollbar-arrow">▲</div>
          <div className="sel-scrollbar-thumb" />
          <div className="sel-scrollbar-arrow">▼</div>
        </div>
        <div className="sel-content-area">
          <div className="sel-icon-wrapper">
            <Image
              src={`/assets/icons/${icon}`}
              alt={iconAlt}
              fill
              style={{ objectFit: "contain" }}
            />
          </div>
          <p className="sel-heading">{heading}</p>
          <p className="sel-description">{description}</p>
        </div>
      </div>
    </div>
  );
}

export default function SelectionWindowComponents() {
  const router = useRouter();
  const [phase, setPhase] = useState("select"); // "select" | "exiting" | "layout"

  function handleWindowClick() {
    setPhase("exiting");
    setTimeout(() => setPhase("layout"), 300);
  }

  // Back from layout → pop back to selection windows
  function handleLayoutBack() {
    setPhase("exiting-layout");
    setTimeout(() => setPhase("select"), 300);
  }

  return (
    <>
      <style>{`
        @keyframes popOut {
          0%   { opacity: 1; transform: scale(1); }
          40%  { opacity: 1; transform: scale(1.06); }
          100% { opacity: 0; transform: scale(0.85); }
        }

        @keyframes selPopIn {
          0%   { opacity: 0; transform: scale(0.88); }
          60%  { opacity: 1; transform: scale(1.04); }
          100% { opacity: 1; transform: scale(1); }
        }

        .sel-outer {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(12px, 1.8vw, 24px);
          /* Allow scroll when strip layout is shown */
          overflow-y: auto;
          overflow-x: hidden;
          scrollbar-width: none;
        }
        .sel-outer::-webkit-scrollbar { display: none; }

        .sel-windows-group {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: clamp(12px, 1.8vw, 24px);
        }

        .sel-windows-group--visible {
          animation: selPopIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        .sel-windows-group--exiting {
          animation: popOut 0.28s cubic-bezier(0.55, 0, 1, 0.45) forwards;
          pointer-events: none;
        }

        .sel-stack {
          width: clamp(300px, 75vw, 860px);
          display: flex;
          flex-direction: row;
          justify-content: center;
          align-items: stretch;
          gap: clamp(14px, 2.5vw, 40px);
        }

        @media (max-width: 640px) {
          .sel-stack {
            flex-direction: column;
            gap: 14px;
            align-items: center;
          }
        }

        .sel-window {
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100, 120, 190, 0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: hidden;
          cursor: pointer;
          flex: 1;
          display: flex;
          flex-direction: column;
          transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1),
                      box-shadow 0.15s ease;
        }

        .sel-window:hover {
          transform: scale(1.04);
          box-shadow: 10px 16px 0px rgba(100, 120, 190, 0.32);
          z-index: 2;
        }

        .sel-titlebar {
          background: #8198ed;
          padding: 8px 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ED;
          flex-shrink: 0;
        }

        .sel-titlebar-title {
          font-size: clamp(0.4rem, 1.8vw, 1rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .sel-titlebar-buttons { display: flex; gap: 4px; }

        .sel-btn-win {
          width: clamp(22px, 3vw, 34px);
          height: clamp(22px, 3vw, 34px);
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #8198ed;
          font-size: clamp(0.3rem, 0.7vw, 0.55rem);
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

        .sel-window-body {
          display: flex;
          flex-direction: row;
          align-items: stretch;
          padding: 10px 10px 14px 10px;
          gap: 6px;
          background: #EFEFFF;
          flex: 1;
        }

        .sel-scrollbar-track {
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

        .sel-scrollbar-arrow {
          font-size: 0.35rem;
          color: #ffffff;
          cursor: default;
          line-height: 1;
        }

        .sel-scrollbar-thumb {
          width: clamp(6px, 1vw, 10px);
          height: 20px;
          background: #ffffff;
          border: 1.5px solid #FFFFFF;
          border-radius: 3px;
        }

        .sel-content-area {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: clamp(8px, 1.2vw, 16px);
          min-width: 0;
          padding: 6px 8px;
        }

        .sel-icon-wrapper {
          position: relative;
          width: clamp(80px, 14vw, 160px);
          height: clamp(80px, 14vw, 160px);
          flex-shrink: 0;
          image-rendering: pixelated;
        }

        .sel-heading {
          font-size: clamp(1rem, 3.5vw, 2.2rem);
          color: #5b7fcb;
          margin: 0;
          text-align: center;
          letter-spacing: 1px;
          line-height: 1.4;
          text-shadow: 0 3px 0px #a8c4f0;
          white-space: pre-line;
        }

        .sel-description {
          font-size: clamp(0.38rem, 1vw, 0.6rem);
          color: #8792C4;
          margin: 0;
          text-align: center;
          line-height: 2;
          letter-spacing: 0.5px;
          white-space: pre-line;
        }

        .back-btn-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%,
            100% 6px, 100% calc(100% - 6px),
            calc(100% - 6px) 100%, 6px 100%,
            0% calc(100% - 6px), 0% 6px
          );
          padding: 5px;
          pointer-events: auto;
          display: inline-block;
        }

        @keyframes backBtnPop {
          0%   { transform: scale(1); }
          40%  { transform: scale(0.88); }
          70%  { transform: scale(1.1); }
          100% { transform: scale(1); }
        }

        .back-btn-portal:active {
          animation: backBtnPop 0.22s ease-out forwards;
        }

        .back-btn {
          display: flex;
          align-items: center;
          gap: clamp(6px, 1vw, 10px);
          background: #a8b8ed;
          border: none;
          cursor: pointer;
          padding: clamp(8px, 1.2vw, 12px) clamp(14px, 2vw, 24px);
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.6rem, 1.4vw, 1rem);
          color: #ffffff;
          letter-spacing: 2px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%,
            100% 5px, 100% calc(100% - 5px),
            calc(100% - 5px) 100%, 5px 100%,
            0% calc(100% - 5px), 0% 5px
          );
          box-shadow: 3px 3px 0px #7088bc, 6px 6px 0px rgba(91,111,188,0.25);
          transition: background 0.08s, box-shadow 0.08s, transform 0.08s;
        }

        .back-btn:hover {
          background: #8fa8e0;
          transform: translate(-1px, -1px);
          box-shadow: 4px 4px 0px #7088bc;
        }

        .back-arrow {
          font-size: clamp(0.7rem, 1.5vw, 1.1rem);
          line-height: 1;
        }
      `}</style>

      <div className="sel-outer">
        {phase !== "layout" ? (
          <div className={`sel-windows-group ${
            phase === "exiting" || phase === "exiting-layout"
              ? "sel-windows-group--exiting"
              : "sel-windows-group--visible"
          }`}>
            <div className="sel-stack">
              <SelectionWindow
                title="upload.exe"
                icon="upload_icon.png"
                iconAlt="Upload"
                heading="UPLOAD"
                description={`Upload Photos directly to\nOmoideCam and get straight\ninto making your memory\nstrip!`}
                onClick={handleWindowClick}
              />
              <SelectionWindow
                title="camera.exe"
                icon="photo_strip_icon.png"
                iconAlt="Take Photos"
                heading={`Take\nPhotos`}
                description={`Take Photos in real time, set\na timer countdown, ready to\nstrike your pose and get\nsnapping!`}
                onClick={handleWindowClick}
              />
            </div>

            <div className="back-btn-portal">
              <button className="back-btn" onClick={() => router.push("/")}>
                <span className="back-arrow">←</span>
                Back
              </button>
            </div>
          </div>
        ) : (
          <StripLayout
            onSelect={(layout) => {
              const params = new URLSearchParams({
                layout: layout.id,
                cols: layout.cols,
                photos: layout.photos,
              });
              router.push(`/camera?${params.toString()}`);
            }}
            onBack={handleLayoutBack}
          />
        )}
      </div>
    </>
  );
}