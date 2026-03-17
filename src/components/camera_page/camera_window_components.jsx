"use client";

import { useRef, useState, useEffect, useCallback } from "react";

export default function CameraWindowComponents({ layout, photos, onPhotoTaken, onRetake, onConfirm }) {
  const videoRef     = useRef(null);
  const canvasRef    = useRef(null);
  const streamRef    = useRef(null);
  const timerRef     = useRef(null);

  const [cameraReady, setCameraReady]           = useState(false);
  const [cameraError, setCameraError]           = useState(null);
  const [detectExpression, setDetectExpression] = useState(false);
  const [timerSecs, setTimerSecs]               = useState(3);
  const [timerOpen, setTimerOpen]               = useState(false);
  const [countdown, setCountdown]               = useState(null);
  const [flash, setFlash]                       = useState(false);
  const [shooting, setShooting]                 = useState(false);

  const totalPhotos = layout.photos;
  const photosTaken = photos.length;
  const photosRef   = useRef(photos);
  photosRef.current = photos;
  const allDone     = photosTaken >= totalPhotos;
  const cols        = layout.cols;
  const slots       = Array.from({ length: totalPhotos }, (_, i) => photos[i] || null);
  const timerSecsRef = useRef(timerSecs);
  timerSecsRef.current = timerSecs;

  const TIMER_OPTIONS = [3, 5, 7, 10];

  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current.play();
            setCameraReady(true);
          };
        }
      } catch {
        setCameraError("Camera access denied.");
      }
    }
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const takePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setFlash(true);
    setTimeout(() => setFlash(false), 280);

    // Play shutter SFX — 1s on last photo, 2s otherwise
    const isLastPhoto = photosRef.current.length + 1 >= totalPhotos;
    const sfx = new Audio("/assets/audio/camera_sfx.mp3");
    sfx.currentTime = 0;
    sfx.play().catch(() => {});
    setTimeout(() => { sfx.pause(); sfx.currentTime = 0; }, isLastPhoto ? 1000 : 2000);

    onPhotoTaken(dataUrl);
  }, [onPhotoTaken]);

  // Countdown → photo → 1s gap → repeat
  const runShot = useCallback((count) => {
    if (count > 0) {
      setCountdown(count);
      timerRef.current = setTimeout(() => runShot(count - 1), 1000);
    } else {
      setCountdown(null);
      takePhoto();
      // After taking, wait 1s then check if more needed
      timerRef.current = setTimeout(() => {
        const taken = photosRef.current.length;
        if (taken < totalPhotos) {
          setCountdown("•");
          timerRef.current = setTimeout(() => {
            setCountdown(null);
            runShot(timerSecsRef.current);
          }, 1000);
        } else {
          setShooting(false);
          setCountdown(null);
        }
      }, 400);
    }
  }, [takePhoto, totalPhotos]);

  function startShooting() {
    if (shooting || allDone || !cameraReady) return;
    setShooting(true);
    runShot(timerSecs);
  }

  function stopShooting() {
    if (timerRef.current) clearTimeout(timerRef.current);
    setShooting(false);
    setCountdown(null);
  }

  useEffect(() => {
    if (allDone && shooting) stopShooting();
  });

  return (
    <>
      <style>{`
        .cw-window {
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100, 120, 190, 0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: hidden;
          width: 100%;
          max-width: clamp(480px, 78vw, 860px);
          display: flex;
          flex-direction: column;
        }

        .cw-titlebar {
          background: #8198ed;
          padding: 7px 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2.5px solid #8198ed;
          flex-shrink: 0;
        }

        .cw-titlebar-title {
          font-size: clamp(0.45rem, 1.5vw, 0.85rem);
          color: #ffffff;
          letter-spacing: 1px;
        }

        .cw-titlebar-buttons { display: flex; gap: 4px; }

        .cw-btn-win {
          width: clamp(18px, 2.2vw, 28px);
          height: clamp(18px, 2.2vw, 28px);
          background: #d4dcf7;
          border: 2px solid #9aaae0;
          color: #8198ed;
          font-size: clamp(0.25rem, 0.55vw, 0.45rem);
          cursor: default;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 4px;
          font-family: 'Press Start 2P', monospace;
          padding: 0;
          flex-shrink: 0;
        }

        .cw-body {
          background: #EFEFFF;
          padding: clamp(5px, 0.8vw, 9px);
          display: flex;
          flex-direction: column;
          gap: clamp(4px, 0.6vw, 7px);
        }

        .cw-controls {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: clamp(8px, 1.2vw, 16px);
        }

        .cw-toggle-label {
          display: flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          font-size: clamp(0.26rem, 0.7vw, 0.45rem);
          color: #8198ed;
          letter-spacing: 0.5px;
          user-select: none;
        }

        .cw-toggle-track {
          width: clamp(28px, 3.2vw, 40px);
          height: clamp(14px, 1.6vw, 20px);
          background: #c8d0f0;
          border-radius: 999px;
          border: 2px solid #8198ed;
          position: relative;
          transition: background 0.2s;
          flex-shrink: 0;
        }

        .cw-toggle-track--on { background: #8198ed; }

        .cw-toggle-thumb {
          position: absolute;
          top: 2px; left: 2px;
          width: clamp(7px, 0.9vw, 12px);
          height: clamp(7px, 0.9vw, 12px);
          background: #ffffff;
          border-radius: 50%;
          transition: transform 0.2s;
        }

        .cw-toggle-track--on .cw-toggle-thumb {
          transform: translateX(clamp(12px, 1.4vw, 18px));
        }

        .cw-timer-wrapper { position: relative; }

        .cw-timer-btn {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.26rem, 0.7vw, 0.45rem);
          color: #8198ed;
          background: #d4dcf7;
          border: 2px solid #8198ed;
          border-radius: 5px;
          padding: clamp(3px, 0.35vw, 5px) clamp(5px, 0.7vw, 10px);
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 4px;
          white-space: nowrap;
        }

        .cw-timer-btn:hover { background: #c4cef5; }

        .cw-timer-dropdown {
          position: absolute;
          top: calc(100% + 3px);
          left: 0;
          background: #ffffff;
          border: 2px solid #8198ed;
          border-radius: 5px;
          overflow: hidden;
          z-index: 100;
          box-shadow: 3px 4px 0px rgba(100,120,190,0.2);
        }

        .cw-timer-option {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.26rem, 0.7vw, 0.45rem);
          color: #8198ed;
          padding: clamp(5px, 0.6vw, 8px) clamp(8px, 1vw, 14px);
          cursor: pointer;
          white-space: nowrap;
        }

        .cw-timer-option:hover { background: #efefff; }
        .cw-timer-option--active { background: #d4dcf7; }

        .cw-counter {
          font-size: clamp(0.24rem, 0.6vw, 0.4rem);
          color: #8792C4;
          letter-spacing: 1px;
          margin-left: auto;
        }

        /* Main row */
        .cw-main {
          display: flex;
          flex-direction: row;
          gap: clamp(6px, 1vw, 12px);
          align-items: stretch;
        }

        .cw-viewport {
          position: relative;
          flex: 1;
          aspect-ratio: 16 / 9;
          background: #c8d0f0;
          border-radius: 5px;
          overflow: hidden;
          border: 2px solid #8198ed;
          min-width: 0;
        }

        .cw-video {
          width: 100%; height: 100%;
          object-fit: cover;
          transform: scaleX(-1);
          display: block;
        }

        .cw-placeholder {
          width: 100%; height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          gap: 6px;
        }

        .cw-placeholder-text {
          font-size: clamp(0.5rem, 2.2vw, 1.2rem);
          color: #8198ed;
          letter-spacing: 3px;
          opacity: 0.5;
        }

        .cw-error-text {
          font-size: clamp(0.24rem, 0.65vw, 0.42rem);
          color: #ed8181;
          text-align: center;
          padding: 0 10px;
        }

        .cw-countdown-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0,0,0,0.25);
          z-index: 10;
        }

        .cw-countdown-num {
          font-size: clamp(2rem, 8vw, 5rem);
          color: #ffffff;
          text-shadow: 0 3px 0px #8198ed;
          animation: cwCountPulse 0.85s ease-out;
        }

        .cw-countdown-gap {
          font-size: clamp(1rem, 3.5vw, 2.2rem);
          color: #ffffff;
          opacity: 0.6;
          letter-spacing: 4px;
          animation: cwGapFade 0.3s ease-out;
        }

        @keyframes cwCountPulse {
          0%   { transform: scale(1.5); opacity: 0.3; }
          100% { transform: scale(1);   opacity: 1; }
        }

        @keyframes cwGapFade {
          0%   { opacity: 0; transform: scale(0.8); }
          100% { opacity: 0.6; transform: scale(1); }
        }

        .cw-flash {
          position: absolute; inset: 0;
          background: #ffffff; z-index: 20;
          animation: cwFlashFade 0.28s ease-out forwards;
          pointer-events: none;
        }

        @keyframes cwFlashFade {
          0% { opacity: 1; } 100% { opacity: 0; }
        }

        .cw-canvas { display: none; }

        /* Layout strip */
        .cw-layout-panel {
          width: clamp(130px, 16vw, 220px);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          flex-shrink: 0;
        }

        .cw-layout-title {
          font-size: clamp(0.28rem, 0.8vw, 0.52rem);
          color: #5b7fcb;
          letter-spacing: 2px;
          text-shadow: 0 2px 0px #a8c4f0;
        }

        .cw-strip {
          width: 100%;
          background: #ffffff;
          box-shadow: 0 2px 8px rgba(100,120,190,0.12);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .cw-strip-top {
          height: clamp(2px, 0.35vw, 5px);
          background: #ffffff;
        }

        .cw-strip-grid {
          display: grid;
          gap: clamp(1px, 0.25vw, 3px);
          background: #e0e4f0;
          margin: 0 clamp(2px, 0.35vw, 4px);
        }

        .cw-slot {
          position: relative;
          width: 100%;
          aspect-ratio: 3 / 2;
          background: #e8eaf6;
          overflow: hidden;
        }

        .cw-slot--empty { animation: cwSlotPulse 2s ease-in-out infinite; }

        @keyframes cwSlotPulse {
          0%, 100% { background: #e8eaf6; }
          50%       { background: #d4d8f0; }
        }

        .cw-slot--filled {
          animation: cwSlotFill 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) both;
        }

        @keyframes cwSlotFill {
          0%   { transform: scale(0.85); opacity: 0.5; }
          100% { transform: scale(1);    opacity: 1; }
        }

        .cw-slot-img { width: 100%; height: 100%; object-fit: cover; }

        .cw-slot-num {
          position: absolute; inset: 0;
          display: flex; align-items: center; justify-content: center;
          font-size: clamp(0.28rem, 0.8vw, 0.5rem);
          color: #b0b8d8;
        }

        .cw-strip-footer {
          height: clamp(7px, 1.2vw, 14px);
          background: #ffffff;
          display: flex; align-items: center; justify-content: center;
        }

        .cw-strip-footer-text {
          font-size: clamp(0.08rem, 0.3vw, 0.2rem);
          color: #8198ed;
          letter-spacing: 1px;
          white-space: nowrap;
        }

        .cw-dots {
          display: flex; gap: 3px;
          justify-content: center;
          flex-wrap: wrap;
        }

        .cw-dot {
          width: clamp(3px, 0.45vw, 6px);
          height: clamp(3px, 0.45vw, 6px);
          border-radius: 50%;
          background: #c8d0f0;
          transition: background 0.2s, transform 0.2s;
        }

        .cw-dot--filled { background: #8198ed; transform: scale(1.25); }

        /* Buttons */
        .cw-actions {
          display: flex;
          flex-direction: row;
          justify-content: center;
          gap: clamp(7px, 1vw, 14px);
        }

        .cw-action-portal {
          background: #ffffff;
          clip-path: polygon(
            6px 0%, calc(100% - 6px) 0%, 100% 6px,
            100% calc(100% - 6px), calc(100% - 6px) 100%,
            6px 100%, 0% calc(100% - 6px), 0% 6px
          );
          padding: 4px;
          display: inline-block;
        }

        @keyframes cwBtnPop {
          0% { transform: scale(1); }
          40% { transform: scale(0.88); }
          70% { transform: scale(1.1); }
          100% { transform: scale(1); }
        }

        .cw-action-portal:active { animation: cwBtnPop 0.22s ease-out forwards; }

        .cw-snap-btn, .cw-stop-btn, .cw-retake-btn, .cw-confirm-btn {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.42rem, 1vw, 0.72rem);
          color: #ffffff;
          border: none;
          cursor: pointer;
          padding: clamp(6px, 0.9vw, 11px) clamp(10px, 1.6vw, 20px);
          letter-spacing: 1px;
          clip-path: polygon(
            5px 0%, calc(100% - 5px) 0%, 100% 5px,
            100% calc(100% - 5px), calc(100% - 5px) 100%,
            5px 100%, 0% calc(100% - 5px), 0% 5px
          );
          white-space: nowrap;
          transition: background 0.08s, transform 0.08s;
        }

        .cw-snap-btn { background: #8198ed; box-shadow: 3px 3px 0px #5b6fbc; }
        .cw-snap-btn:hover:not(:disabled) { background: #7088e0; transform: translate(-1px,-1px); }
        .cw-snap-btn:disabled { opacity: 0.35; cursor: default; }

        .cw-stop-btn { background: #ed9898; box-shadow: 3px 3px 0px #bc7070; }
        .cw-stop-btn:hover { background: #e08080; transform: translate(-1px,-1px); }

        .cw-retake-btn { background: #a8b8ed; box-shadow: 3px 3px 0px #7088bc; }
        .cw-retake-btn:hover:not(:disabled) { background: #8fa8e0; transform: translate(-1px,-1px); }
        .cw-retake-btn:disabled { opacity: 0.35; cursor: default; }

        .cw-confirm-btn { background: #8198ed; box-shadow: 3px 3px 0px #5b6fbc; }
        .cw-confirm-btn:hover:not(:disabled) { background: #7088e0; transform: translate(-1px,-1px); }
        .cw-confirm-btn:disabled { opacity: 0.35; cursor: default; }

        @media (max-width: 500px) {
          .cw-main { flex-direction: column; }
          .cw-layout-panel { width: 100%; flex-direction: row; align-items: center; }
          .cw-strip { width: clamp(70px, 22vw, 100px); }
          .cw-viewport { aspect-ratio: 4 / 3; }
        }
      `}</style>

      <div className="cw-window">
        <div className="cw-titlebar">
          <span className="cw-titlebar-title">Camera</span>
          <div className="cw-titlebar-buttons">
            <button className="cw-btn-win">-</button>
            <button className="cw-btn-win">[ ]</button>
            <button className="cw-btn-win">x</button>
          </div>
        </div>

        <div className="cw-body">
          <div className="cw-controls">
            <label className="cw-toggle-label" onClick={() => setDetectExpression(v => !v)}>
              <span>Detect Expression</span>
              <div className={`cw-toggle-track ${detectExpression ? "cw-toggle-track--on" : ""}`}>
                <div className="cw-toggle-thumb" />
              </div>
            </label>

            <div className="cw-timer-wrapper">
              <button className="cw-timer-btn" onClick={() => !shooting && setTimerOpen(v => !v)}>
                {timerSecs}s ▾
              </button>
              {timerOpen && (
                <div className="cw-timer-dropdown">
                  {TIMER_OPTIONS.map(t => (
                    <div
                      key={t}
                      className={`cw-timer-option ${t === timerSecs ? "cw-timer-option--active" : ""}`}
                      onClick={() => { setTimerSecs(t); setTimerOpen(false); }}
                    >
                      {t}s
                    </div>
                  ))}
                </div>
              )}
            </div>

            <span className="cw-counter">{photosTaken}/{totalPhotos}</span>
          </div>

          <div className="cw-main">
            <div className="cw-viewport">
              {cameraError ? (
                <div className="cw-placeholder">
                  <span className="cw-placeholder-text">CAMERA</span>
                  <span className="cw-error-text">{cameraError}</span>
                </div>
              ) : (
                <>
                  {!cameraReady && (
                    <div className="cw-placeholder">
                      <span className="cw-placeholder-text">CAMERA</span>
                    </div>
                  )}
                  <video
                    ref={videoRef}
                    className="cw-video"
                    autoPlay playsInline muted
                    style={{ display: cameraReady ? "block" : "none" }}
                  />
                </>
              )}

              {countdown !== null && (
                <div className="cw-countdown-overlay">
                  {countdown === "•" ? (
                    <span className="cw-countdown-gap">• • •</span>
                  ) : (
                    <span key={countdown} className="cw-countdown-num">{countdown}</span>
                  )}
                </div>
              )}

              {flash && <div className="cw-flash" />}
            </div>

            <div className="cw-layout-panel">
              <span className="cw-layout-title">Layout</span>
              <div className="cw-strip">
                <div className="cw-strip-top" />
                <div
                  className="cw-strip-grid"
                  style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
                >
                  {slots.map((photo, i) => (
                    <div key={i} className={`cw-slot ${photo ? "cw-slot--filled" : "cw-slot--empty"}`}>
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={photo} alt={`Photo ${i + 1}`} className="cw-slot-img" />
                      ) : (
                        <span className="cw-slot-num">{i + 1}</span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="cw-strip-footer">
                  <span className="cw-strip-footer-text">OmoideCam</span>
                </div>
              </div>
              <div className="cw-dots">
                {slots.map((photo, i) => (
                  <div key={i} className={`cw-dot ${photo ? "cw-dot--filled" : ""}`} />
                ))}
              </div>
            </div>
          </div>

          <canvas ref={canvasRef} className="cw-canvas" />

          <div className="cw-actions">
            {!allDone && !shooting && (
              <div className="cw-action-portal">
                <button className="cw-snap-btn" onClick={startShooting} disabled={!cameraReady}>
                  Start ▶
                </button>
              </div>
            )}
            {shooting && (
              <div className="cw-action-portal">
                <button className="cw-stop-btn" onClick={stopShooting}>Stop ■</button>
              </div>
            )}
            <div className="cw-action-portal">
              <button
                className="cw-retake-btn"
                onClick={() => { stopShooting(); onRetake(); }}
                disabled={photosTaken === 0}
              >
                Retake
              </button>
            </div>
            <div className="cw-action-portal">
              <button className="cw-confirm-btn" onClick={onConfirm} disabled={photosTaken === 0}>
                Confirm
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}