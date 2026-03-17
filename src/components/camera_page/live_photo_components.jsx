"use client";

import { useRef, useState, useEffect, useCallback } from "react";

// ─── Filter catalogue ─────────────────────────────────────────────────────────
// type "head_top"     → bunny: normal size, bottom anchored at hairline
// type "head_top_cat" → cat ears: sits ON TOP of head hair, anchored higher
// type "head_top_big" → cowboy/grad/pirate: larger scale, bottom at hairline
// type "dog_head"     → dog ears: placed on top of head (above eye line)
// type "ear_right"    → sunflower: right ear
const FILTERS = [
  { id: "none",      label: "None",   src: null,                                      type: "none"         },
  { id: "bunny",     label: "Bunny",  src: "/assets/cosmetics/bunny_ears_filter.png", type: "head_top"     },
  { id: "cat",       label: "Cat",    src: "/assets/cosmetics/cat_filter.png",        type: "head_top_cat" },
  { id: "cowboy",    label: "Cowboy", src: "/assets/cosmetics/cowboy_hat.png",        type: "head_top_big" },
  { id: "dog",       label: "Dog",    src: "/assets/cosmetics/dog_filter.png",        type: "dog_head"     },
  { id: "grad",      label: "Grad",   src: "/assets/cosmetics/grad_cap.png",          type: "head_top_big" },
  { id: "pirate",    label: "Pirate", src: "/assets/cosmetics/pirate_hat.png",        type: "head_top_big" },
  { id: "sunflower", label: "Flower", src: "/assets/cosmetics/pixel_sunflower.png",   type: "ear_right"    },
];

const FILTERS_PER_PAGE = 4; // how many filter slots visible at once

// ─── EMA landmark smoother ────────────────────────────────────────────────────
function smoothLandmarks(prev, next, alpha = 0.4) {
  if (!prev) return next;
  return next.map((lm, i) => ({
    x: prev[i].x * (1 - alpha) + lm.x * alpha,
    y: prev[i].y * (1 - alpha) + lm.y * alpha,
    z: prev[i].z * (1 - alpha) + lm.z * alpha,
  }));
}

export default function LivePhotoComponents({ layout, photos, onPhotoTaken, onRetake, onConfirm }) {
  // ── Refs ───────────────────────────────────────────────────────────────────
  const videoRef          = useRef(null);
  const canvasRef         = useRef(null);
  const overlayRef        = useRef(null);
  const streamRef         = useRef(null);
  const timerRef          = useRef(null);
  const rafRef            = useRef(null);
  const faceLandmarkerRef = useRef(null);
  const filterImgRef      = useRef({});
  const smoothFaceRef     = useRef(null);
  const photosRef         = useRef(photos);
  photosRef.current       = photos;
  const timerSecsRef      = useRef(3);

  // ── State ──────────────────────────────────────────────────────────────────
  const [cameraReady,   setCameraReady]   = useState(false);
  const [cameraError,   setCameraError]   = useState(null);
  const [activeFilter,  setActiveFilter]  = useState("none");
  const [filterPage,    setFilterPage]    = useState(0);
  const [mpReady,       setMpReady]       = useState(false);
  const [mpLoading,     setMpLoading]     = useState(false);
  const [mpError,       setMpError]       = useState(null);
  const [timerSecs,     setTimerSecs]     = useState(3);
  const [timerOpen,     setTimerOpen]     = useState(false);
  const [countdown,     setCountdown]     = useState(null);
  const [flash,         setFlash]         = useState(false);
  const [shooting,      setShooting]      = useState(false);

  timerSecsRef.current = timerSecs;

  const totalPhotos  = layout.photos;
  const photosTaken  = photos.length;
  const allDone      = photosTaken >= totalPhotos;
  const cols         = layout.cols;
  const slots        = Array.from({ length: totalPhotos }, (_, i) => photos[i] || null);
  const TIMER_OPTIONS = [3, 5, 7, 10];

  // Pagination
  const totalPages    = Math.ceil(FILTERS.length / FILTERS_PER_PAGE);
  const visibleFilters = FILTERS.slice(
    filterPage * FILTERS_PER_PAGE,
    filterPage * FILTERS_PER_PAGE + FILTERS_PER_PAGE
  );

  // ── Preload filter images ──────────────────────────────────────────────────
  useEffect(() => {
    FILTERS.forEach(f => {
      if (f.src && !filterImgRef.current[f.id]) {
        const img = new Image();
        img.src = f.src;
        filterImgRef.current[f.id] = img;
      }
    });
  }, []);

  // ── Camera ─────────────────────────────────────────────────────────────────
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
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // ── Load MediaPipe FaceLandmarker ──────────────────────────────────────────
  useEffect(() => {
    if (mpReady || mpLoading) return;
    setMpLoading(true);
    setMpError(null);

    async function loadMP() {
      try {
        const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
        const filesetResolver = await FilesetResolver.forVisionTasks("/mediapipe-wasm");
        faceLandmarkerRef.current = await FaceLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath: "/mediapipe-models/face_landmarker.task",
            delegate: "GPU",
          },
          outputFaceBlendshapes: false,
          runningMode: "VIDEO",
          numFaces: 1,
        });
        setMpReady(true);
        setMpLoading(false);
      } catch (e) {
        console.error("MediaPipe load failed:", e);
        setMpError("Filter AI failed to load.");
        setMpLoading(false);
      }
    }
    loadMP();
  }, [mpReady, mpLoading]);

  // ── Filter rendering ───────────────────────────────────────────────────────
  // KEY FIX: The video is CSS-flipped (scaleX(-1)) but the canvas is NOT flipped.
  // MediaPipe landmarks are in video-native space (unflipped).
  // To match the mirrored display we must mirror landmark X:  mirroredX = W - (lm.x * W)
  // Then we draw WITHOUT ctx.scale(-1,1) — the image is already in display space.

  function renderFilter(ctx, lm, W, H, filterId) {
    const filterDef = FILTERS.find(f => f.id === filterId);
    if (!filterDef?.src) return;

    const img = filterImgRef.current[filterId];
    if (!img?.complete || img.naturalWidth === 0) return;

    // Mirror a landmark into display (CSS-flipped) space
    const mp = (i) => ({
      x: W - lm[i].x * W,   // ← mirror X to match CSS scaleX(-1)
      y: lm[i].y * H,
    });

    // ── Stable face outline (36 pts) for width/height ──
    const outlineIdxs = [
      10,338,297,332,284,251,389,356,454,323,361,288,
      397,365,379,378,400,377,152,148,176,149,150,136,
      172,58,132,93,234,127,162,21,54,103,67,109
    ];
    const oxs = outlineIdxs.map(i => mp(i).x);
    const oys = outlineIdxs.map(i => mp(i).y);

    const faceLeft   = Math.min(...oxs);
    const faceRight  = Math.max(...oxs);
    const faceTop    = Math.min(...oys);
    const faceBottom = Math.max(...oys);
    const faceW      = faceRight - faceLeft;
    const faceH      = faceBottom - faceTop;
    const faceCx     = (faceLeft + faceRight) / 2;

    // Head tilt: use mirrored eye corners
    // In mirrored space, lm[33] is right eye outer, lm[263] is left eye outer
    const eyeR = mp(33);   // right outer in display
    const eyeL = mp(263);  // left outer in display
    const angle = Math.atan2(eyeL.y - eyeR.y, eyeL.x - eyeR.x);

    // Forehead / skull-top anchor
    // lm 10 = top of forehead, lm 151 = upper forehead, lm 9 = mid-forehead
    // Math.min gives the smallest Y = highest point on screen (canvas Y=0 is top)
    const foreheadY = Math.min(mp(10).y, mp(151).y, mp(9).y);

    // Eye-centre Y — used to sanity-check we're above the eyes
    const eyeCentreY = (mp(33).y + mp(263).y) / 2;

    ctx.save();

    // drawImg: call after ctx.translate + ctx.rotate.
    // Flips Y so image is right-side-up after the X-mirror coordinate change.
    const drawImg = (image, w, h) => {
      ctx.scale(1, -1);
      ctx.drawImage(image, -w / 2, -h / 2, w, h);
    };

    if (filterDef.type === "head_top") {
      // ── Bunny ears: normal size, image bottom sits at hairline ──
      const ar   = img.naturalWidth / img.naturalHeight || 1;
      const imgW = faceW * 1.65;
      const imgH = imgW / ar;
      // Image bottom = foreheadY + small overlap into hair
      const cy = foreheadY + imgH * 0.08 - imgH / 2;

      ctx.translate(faceCx, cy);
      ctx.rotate(angle);
      drawImg(img, imgW, imgH);

    } else if (filterDef.type === "head_top_cat") {
      // ── Cat ears: sit clearly above/on top of the head ──
      const ar   = img.naturalWidth / img.naturalHeight || 1;
      const imgW = faceW * 1.6;
      const imgH = imgW / ar;
      // Push centre well above foreheadY so ear tips clear the skull top
      const cy = foreheadY - imgH * 0.30;

      ctx.translate(faceCx, cy);
      ctx.rotate(angle);
      drawImg(img, imgW, imgH);

    } else if (filterDef.type === "head_top_big") {
      // ── Cowboy / Grad / Pirate: bigger scale, image bottom at hairline ──
      const ar   = img.naturalWidth / img.naturalHeight || 1;
      // Scale: grad cap needs to be biggest, cowboy/pirate slightly smaller
      const scale = filterId === "grad"   ? 2.2
                  : filterId === "cowboy" ? 2.0
                  : 2.4; // pirate — bigger
      const imgW = faceW * scale;
      const imgH = imgW / ar;

      // Per-hat vertical nudge so brim/base lands correctly at hairline
      const nudge = filterId === "grad"   ? imgH * 0.20   // tassel overhangs → sit lower
                  : filterId === "cowboy" ? imgH * 0.22   // wide brim → overlap more
                  : imgH * 0.15;                          // pirate hat

      const cy = foreheadY + nudge - imgH / 2;

      ctx.translate(faceCx, cy);
      ctx.rotate(angle);
      drawImg(img, imgW, imgH);

    } else if (filterDef.type === "dog_head") {
      // ── Dog ears: big, centred on upper face/forehead area ──
      const ar   = img.naturalWidth / img.naturalHeight || 1;
      const imgW = faceW * 2.6;   // much bigger
      const imgH = imgW / ar;

      // Image bottom = eyeCentreY + 30% of faceH → pulls image DOWN so ears
      // sit around the top of the head rather than floating above it
      const bottomAnchor = eyeCentreY + faceH * 0.30;
      const cy = bottomAnchor - imgH / 2;

      ctx.translate(faceCx, cy);
      ctx.rotate(angle);
      drawImg(img, imgW, imgH);

    } else if (filterDef.type === "ear_right") {
      // ── Sunflower: right ear (landmark 234 = right ear tragus) ──
      const earPt = mp(234);
      const ar    = img.naturalWidth / img.naturalHeight || 1;
      const imgW  = faceW * 0.52;
      const imgH  = imgW / ar;

      ctx.translate(earPt.x, earPt.y);
      ctx.rotate(angle);
      drawImg(img, imgW, imgH);
    }

    ctx.restore();
  }

  // ── Main render loop ───────────────────────────────────────────────────────
  const drawLoop = useCallback(() => {
    if (!cameraReady || !videoRef.current || !overlayRef.current) return;

    const video   = videoRef.current;
    const overlay = overlayRef.current;
    overlay.width  = video.videoWidth  || 640;
    overlay.height = video.videoHeight || 480;
    const ctx = overlay.getContext("2d");
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    if (faceLandmarkerRef.current && activeFilter !== "none") {
      try {
        const result = faceLandmarkerRef.current.detectForVideo(video, performance.now());
        if (result?.faceLandmarks?.length) {
          smoothFaceRef.current = smoothLandmarks(
            smoothFaceRef.current,
            result.faceLandmarks[0],
            0.4
          );
        }
      } catch { /* skip frame */ }

      if (smoothFaceRef.current) {
        renderFilter(ctx, smoothFaceRef.current, overlay.width, overlay.height, activeFilter);
      }
    }

    rafRef.current = requestAnimationFrame(drawLoop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraReady, activeFilter]);

  useEffect(() => {
    if (cameraReady) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(drawLoop);
    }
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [drawLoop, cameraReady]);

  // ── Photo capture ──────────────────────────────────────────────────────────
  const takePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");

    // Draw mirrored video frame
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    // Composite filter overlay (already in display/mirrored space)
    if (activeFilter !== "none" && overlayRef.current) {
      ctx.drawImage(overlayRef.current, 0, 0, canvas.width, canvas.height);
    }

    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setFlash(true);
    setTimeout(() => setFlash(false), 280);

    const isLast = photosRef.current.length + 1 >= totalPhotos;
    const sfx = new Audio("/assets/audio/camera_sfx.mp3");
    sfx.currentTime = 0;
    sfx.play().catch(() => {});
    setTimeout(() => { sfx.pause(); sfx.currentTime = 0; }, isLast ? 1000 : 2000);

    onPhotoTaken(dataUrl);
  }, [onPhotoTaken, activeFilter, totalPhotos]);

  // ── Countdown / shooting ───────────────────────────────────────────────────
  const runShot = useCallback((count) => {
    if (count > 0) {
      setCountdown(count);
      timerRef.current = setTimeout(() => runShot(count - 1), 1000);
    } else {
      setCountdown(null);
      takePhoto();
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

  useEffect(() => { if (allDone && shooting) stopShooting(); });

  // ── JSX ───────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        /* ═══════════════════════════════════════════════
           WINDOW SHELL
        ═══════════════════════════════════════════════ */
        .lp-window {
          background: #cdd6f0;
          border-radius: 14px;
          border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100,120,190,0.25);
          font-family: 'Press Start 2P', monospace;
          overflow: visible;
          width: 100%;
          max-width: clamp(340px, 96vw, 900px);
          display: flex;
          flex-direction: column;
        }
        .lp-titlebar {
          background: #8198ed;
          padding: 7px 10px;
          display: flex; align-items: center; justify-content: space-between;
          border-bottom: 2.5px solid #8198ed; flex-shrink: 0;
          border-radius: 11px 11px 0 0;
        }
        .lp-titlebar-title {
          font-size: clamp(0.5rem, 3vw, 0.85rem);
          color: #fff; letter-spacing: 1px;
        }
        .lp-titlebar-buttons { display: flex; gap: 4px; }
        .lp-btn-win {
          width: clamp(20px, 5vw, 28px); height: clamp(20px, 5vw, 28px);
          background: #d4dcf7; border: 2px solid #9aaae0; color: #8198ed;
          font-size: clamp(0.28rem, 1.5vw, 0.45rem); cursor: default;
          display: flex; align-items: center; justify-content: center;
          border-radius: 4px; font-family: 'Press Start 2P', monospace;
          padding: 0; flex-shrink: 0;
        }

        /* ═══════════════════════════════════════════════
           BODY
        ═══════════════════════════════════════════════ */
        .lp-body {
          background: #EFEFFF;
          padding: clamp(7px, 2vw, 12px);
          display: flex; flex-direction: column;
          gap: clamp(6px, 1.8vw, 10px);
          border-radius: 0 0 11px 11px;
        }

        /* ═══════════════════════════════════════════════
           FILTER STRIP
        ═══════════════════════════════════════════════ */
        .lp-filter-strip-row {
          display: flex; flex-direction: row;
          align-items: center;
          gap: clamp(5px, 1.5vw, 10px);
        }
        .lp-filter-slots {
          display: flex; flex-direction: row;
          gap: clamp(5px, 1.5vw, 10px);
          align-items: center;
          flex: 1;
          min-width: 0;
        }
        /* Filter slot: big on mobile, scales on desktop */
        .lp-filter-slot {
          flex: 1;
          min-width: 0;
          aspect-ratio: 1;
          max-width: 90px;
          border: 2.5px solid #8198ed;
          border-radius: 8px;
          background: #e8ecfa;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          overflow: hidden;
          transition: border-color 0.15s, background 0.15s, transform 0.12s, box-shadow 0.12s;
          padding: 0;
          -webkit-tap-highlight-color: transparent;
        }
        .lp-filter-slot:hover, .lp-filter-slot:active {
          background: #d4dcf7; border-color: #5b6fbc;
          transform: translateY(-2px);
        }
        .lp-filter-slot--active {
          border-color: #5b6fbc; background: #cdd6f0;
          box-shadow: 0 3px 0px #5b6fbc; transform: translateY(-2px);
        }
        .lp-filter-slot--none {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.7rem, 3vw, 1rem);
          color: #8198ed;
        }
        .lp-filter-slot img {
          width: 82%; height: 82%;
          object-fit: contain; pointer-events: none; display: block;
        }

        /* Nav arrows — square, match slot height via aspect-ratio */
        .lp-strip-nav {
          aspect-ratio: 1;
          width: clamp(38px, 8vw, 56px);
          flex-shrink: 0;
          background: #d4dcf7;
          border: 2.5px solid #8198ed;
          border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          transition: background 0.12s, transform 0.1s;
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.55rem, 2.5vw, 0.85rem);
          color: #8198ed;
          text-shadow: 1px 1px 0px #5b6fbc;
          padding: 0;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
        }
        .lp-strip-nav:hover:not(:disabled),
        .lp-strip-nav:active:not(:disabled) { background: #c4cef5; transform: translateY(-1px); }
        .lp-strip-nav:disabled { opacity: 0.28; cursor: default; }

        .lp-strip-dots {
          display: flex; gap: 4px; align-items: center; flex-shrink: 0;
        }
        .lp-strip-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: #c8d0f0; transition: background 0.2s;
        }
        .lp-strip-dot--active { background: #8198ed; }

        /* ═══════════════════════════════════════════════
           CONTROLS ROW
        ═══════════════════════════════════════════════ */
        .lp-controls {
          display: flex; flex-direction: row;
          align-items: center; gap: clamp(8px, 2vw, 16px);
          flex-wrap: wrap;
        }
        .lp-timer-wrapper { position: relative; }
        .lp-timer-btn {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.42rem, 2vw, 0.55rem);
          color: #8198ed; background: #d4dcf7;
          border: 2px solid #8198ed; border-radius: 5px;
          padding: clamp(5px, 1.2vw, 8px) clamp(8px, 2vw, 14px);
          cursor: pointer; display: flex; align-items: center; gap: 5px;
          white-space: nowrap;
          -webkit-tap-highlight-color: transparent;
        }
        .lp-timer-btn:hover { background: #c4cef5; }
        .lp-timer-dropdown {
          position: absolute; top: calc(100% + 4px); left: 0;
          background: #fff; border: 2px solid #8198ed;
          border-radius: 5px; overflow: hidden; z-index: 200;
          box-shadow: 3px 4px 0px rgba(100,120,190,0.2);
        }
        .lp-timer-option {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.38rem, 1.8vw, 0.5rem); color: #8198ed;
          padding: clamp(7px, 1.5vw, 10px) clamp(10px, 2vw, 16px);
          cursor: pointer; white-space: nowrap;
        }
        .lp-timer-option:hover { background: #efefff; }
        .lp-timer-option--active { background: #d4dcf7; }
        .lp-counter {
          font-size: clamp(0.38rem, 1.8vw, 0.5rem);
          color: #8792C4; letter-spacing: 1px; margin-left: auto;
        }
        .lp-mp-loading {
          font-size: clamp(0.32rem, 1.5vw, 0.42rem); color: #a8b4e0;
          letter-spacing: 1px; padding: 3px 8px;
          border: 1.5px dashed #a8b4e0; border-radius: 4px;
          animation: lpBlink 1s ease-in-out infinite;
        }
        .lp-mp-error {
          font-size: clamp(0.32rem, 1.5vw, 0.42rem); color: #ed8181;
          padding: 3px 8px; border: 1.5px dashed #ed8181; border-radius: 4px;
        }
        @keyframes lpBlink { 0%,100%{opacity:1} 50%{opacity:0.35} }

        /* ═══════════════════════════════════════════════
           MAIN ROW — camera + layout strip
           Desktop: side by side
           Mobile:  camera full width, strip below as horizontal scroll
        ═══════════════════════════════════════════════ */
        .lp-main {
          display: flex;
          flex-direction: row;
          gap: clamp(6px, 1.5vw, 14px);
          align-items: flex-start;
        }

        /* ── Viewport ── */
        .lp-viewport {
          position: relative;
          flex: 1;
          /* Taller on mobile — use 4:3 always, less squished than 16:9 */
          aspect-ratio: 4 / 3;
          background: #c8d0f0;
          border-radius: 8px;
          overflow: hidden;
          border: 2px solid #8198ed;
          min-width: 0;
        }
        .lp-video {
          position: absolute; inset: 0;
          width: 100%; height: 100%;
          object-fit: cover; transform: scaleX(-1); display: block;
        }
        .lp-overlay {
          position: absolute; inset: 0;
          width: 100%; height: 100%;
          pointer-events: none; z-index: 5;
        }
        .lp-placeholder {
          position: absolute; inset: 0;
          display: flex; align-items: center; justify-content: center;
          flex-direction: column; gap: 8px;
        }
        .lp-placeholder-text {
          font-size: clamp(0.7rem, 4vw, 1.4rem);
          color: #8198ed; letter-spacing: 3px; opacity: 0.5;
        }
        .lp-error-text {
          font-size: clamp(0.3rem, 1.5vw, 0.5rem);
          color: #ed8181; text-align: center; padding: 0 12px;
        }
        .lp-countdown-overlay {
          position: absolute; inset: 0;
          display: flex; align-items: center; justify-content: center;
          background: rgba(0,0,0,0.28); z-index: 10;
        }
        .lp-countdown-num {
          font-size: clamp(3rem, 14vw, 6rem); color: #fff;
          text-shadow: 0 3px 0px #8198ed; animation: lpCountPulse 0.85s ease-out;
        }
        .lp-countdown-gap {
          font-size: clamp(1.2rem, 5vw, 2.5rem); color: #fff;
          opacity: 0.6; letter-spacing: 5px; animation: lpGapFade 0.3s ease-out;
        }
        @keyframes lpCountPulse { 0%{transform:scale(1.5);opacity:0.3} 100%{transform:scale(1);opacity:1} }
        @keyframes lpGapFade    { 0%{opacity:0;transform:scale(0.8)} 100%{opacity:0.6;transform:scale(1)} }
        .lp-flash {
          position: absolute; inset: 0; background: #fff; z-index: 20;
          pointer-events: none; animation: lpFlashFade 0.28s ease-out forwards;
        }
        @keyframes lpFlashFade { 0%{opacity:1} 100%{opacity:0} }
        .lp-canvas { display: none; }

        /* ── Layout strip panel — desktop: right column, mobile: bottom row ── */
        .lp-layout-panel {
          width: clamp(110px, 14vw, 200px);
          display: flex; flex-direction: column;
          align-items: center; gap: 5px; flex-shrink: 0;
        }
        .lp-layout-title {
          font-size: clamp(0.32rem, 1.4vw, 0.55rem);
          color: #5b7fcb; letter-spacing: 2px;
          text-shadow: 0 2px 0px #a8c4f0;
        }
        .lp-strip {
          width: 100%; background: #fff;
          box-shadow: 0 2px 8px rgba(100,120,190,0.12);
          display: flex; flex-direction: column; overflow: hidden;
        }
        .lp-strip-top { height: clamp(3px, 0.5vw, 6px); background: #fff; }
        .lp-strip-grid {
          display: grid; gap: clamp(2px, 0.4vw, 4px);
          background: #e0e4f0; margin: 0 clamp(3px, 0.5vw, 6px);
        }
        .lp-slot {
          position: relative; width: 100%;
          aspect-ratio: 3 / 2; background: #e8eaf6; overflow: hidden;
        }
        .lp-slot--empty { animation: lpSlotPulse 2s ease-in-out infinite; }
        @keyframes lpSlotPulse { 0%,100%{background:#e8eaf6} 50%{background:#d4d8f0} }
        .lp-slot--filled { animation: lpSlotFill 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }
        @keyframes lpSlotFill { 0%{transform:scale(0.85);opacity:0.5} 100%{transform:scale(1);opacity:1} }
        .lp-slot-img { width: 100%; height: 100%; object-fit: cover; }
        .lp-slot-num {
          position: absolute; inset: 0;
          display: flex; align-items: center; justify-content: center;
          font-size: clamp(0.32rem, 1.2vw, 0.55rem); color: #b0b8d8;
        }
        .lp-strip-footer {
          height: clamp(8px, 1.4vw, 16px); background: #fff;
          display: flex; align-items: center; justify-content: center;
        }
        .lp-strip-footer-text {
          font-size: clamp(0.1rem, 0.4vw, 0.22rem);
          color: #8198ed; letter-spacing: 1px; white-space: nowrap;
        }
        .lp-dots {
          display: flex; gap: 4px; justify-content: center; flex-wrap: wrap;
        }
        .lp-dot {
          width: clamp(4px, 1vw, 7px); height: clamp(4px, 1vw, 7px);
          border-radius: 50%; background: #c8d0f0;
          transition: background 0.2s, transform 0.2s;
        }
        .lp-dot--filled { background: #8198ed; transform: scale(1.25); }

        /* ═══════════════════════════════════════════════
           ACTION BUTTONS
        ═══════════════════════════════════════════════ */
        .lp-actions {
          display: flex; flex-direction: row;
          justify-content: center;
          gap: clamp(8px, 2vw, 16px);
          flex-wrap: wrap;
        }
        .lp-action-portal {
          background: #fff;
          clip-path: polygon(6px 0%,calc(100% - 6px) 0%,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0% calc(100% - 6px),0% 6px);
          padding: 4px; display: inline-block;
        }
        @keyframes lpBtnPop {
          0%{transform:scale(1)} 40%{transform:scale(0.88)}
          70%{transform:scale(1.1)} 100%{transform:scale(1)}
        }
        .lp-action-portal:active { animation: lpBtnPop 0.22s ease-out forwards; }
        .lp-snap-btn,.lp-stop-btn,.lp-retake-btn,.lp-confirm-btn {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.5rem, 2.5vw, 0.78rem);
          color: #fff; border: none; cursor: pointer;
          padding: clamp(8px, 2vw, 13px) clamp(12px, 3vw, 22px);
          letter-spacing: 1px;
          clip-path: polygon(5px 0%,calc(100% - 5px) 0%,100% 5px,100% calc(100% - 5px),calc(100% - 5px) 100%,5px 100%,0% calc(100% - 5px),0% 5px);
          white-space: nowrap; transition: background 0.08s, transform 0.08s;
          -webkit-tap-highlight-color: transparent;
        }
        .lp-snap-btn    { background: #8198ed; box-shadow: 3px 3px 0px #5b6fbc; }
        .lp-snap-btn:hover:not(:disabled)    { background: #7088e0; transform: translate(-1px,-1px); }
        .lp-snap-btn:disabled                { opacity: 0.35; cursor: default; }
        .lp-stop-btn    { background: #ed9898; box-shadow: 3px 3px 0px #bc7070; }
        .lp-stop-btn:hover                   { background: #e08080; transform: translate(-1px,-1px); }
        .lp-retake-btn  { background: #a8b8ed; box-shadow: 3px 3px 0px #7088bc; }
        .lp-retake-btn:hover:not(:disabled)  { background: #8fa8e0; transform: translate(-1px,-1px); }
        .lp-retake-btn:disabled              { opacity: 0.35; cursor: default; }
        .lp-confirm-btn { background: #8198ed; box-shadow: 3px 3px 0px #5b6fbc; }
        .lp-confirm-btn:hover:not(:disabled) { background: #7088e0; transform: translate(-1px,-1px); }
        .lp-confirm-btn:disabled             { opacity: 0.35; cursor: default; }

        /* ═══════════════════════════════════════════════
           MOBILE OVERRIDES  (≤ 600px)
        ═══════════════════════════════════════════════ */
        @media (max-width: 600px) {
          .lp-window { max-width: 100%; border-radius: 10px; }

          /* Camera fills full width, taller aspect ratio */
          .lp-main { flex-direction: column; gap: 10px; }
          .lp-viewport { aspect-ratio: 3 / 4; width: 100%; }

          /* Layout strip becomes a compact horizontal row below the camera */
          .lp-layout-panel {
            width: 100%;
            flex-direction: row;
            align-items: center;
            gap: 8px;
          }
          .lp-layout-title { writing-mode: horizontal-tb; font-size: 0.38rem; flex-shrink: 0; }
          .lp-strip {
            flex: 1;
            flex-direction: row;       /* slots flow left→right */
          }
          .lp-strip-top { width: clamp(3px, 0.8vw, 6px); height: auto; } /* left border */
          .lp-strip-grid {
            grid-template-columns: repeat(${totalPhotos}, 1fr) !important;
            grid-template-rows: 1fr;
            margin: clamp(2px, 0.5vw, 4px) 0;
            flex: 1;
          }
          .lp-slot { aspect-ratio: 3 / 2; }
          .lp-strip-footer { display: none; }
          .lp-dots { flex-direction: row; gap: 5px; flex-shrink: 0; }
          .lp-dot { width: 7px; height: 7px; }

          /* Filter slots bigger on mobile — 4 visible, larger tap targets */
          .lp-filter-slot { min-width: clamp(52px, 18vw, 72px); }
          .lp-strip-nav { width: clamp(44px, 12vw, 60px); }

          /* Bigger text throughout on mobile */
          .lp-counter { font-size: 0.48rem; }
          .lp-timer-btn { font-size: 0.44rem; }

          /* Buttons full-width row, bigger tap area */
          .lp-actions { gap: 10px; }
          .lp-snap-btn,.lp-stop-btn,.lp-retake-btn,.lp-confirm-btn {
            font-size: 0.55rem;
            padding: 11px 16px;
          }
        }

        /* Very small screens */
        @media (max-width: 380px) {
          .lp-filter-slot { min-width: clamp(44px, 20vw, 58px); }
          .lp-strip-nav { width: clamp(38px, 13vw, 50px); }
        }
      `}</style>

      <div className="lp-window">
        <div className="lp-titlebar">
          <span className="lp-titlebar-title">Camera</span>
          <div className="lp-titlebar-buttons">
            <button className="lp-btn-win">-</button>
            <button className="lp-btn-win">[ ]</button>
            <button className="lp-btn-win">x</button>
          </div>
        </div>

        <div className="lp-body">

          {/* ── Filter strip with pagination ── */}
          <div className="lp-filter-strip-row">
            {/* Prev arrow */}
            <button
              className="lp-strip-nav"
              onClick={() => setFilterPage(p => Math.max(0, p - 1))}
              disabled={filterPage === 0}
            >
              ❮
            </button>

            <div className="lp-filter-slots">
              {visibleFilters.map(f => (
                <button
                  key={f.id}
                  className={`lp-filter-slot${f.id === "none" ? " lp-filter-slot--none" : ""}${activeFilter === f.id ? " lp-filter-slot--active" : ""}`}
                  onClick={() => setActiveFilter(f.id)}
                  title={f.label}
                >
                  {f.src
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={f.src} alt={f.label} />
                    : <span>✕</span>
                  }
                </button>
              ))}
            </div>

            {/* Next arrow */}
            <button
              className="lp-strip-nav"
              onClick={() => setFilterPage(p => Math.min(totalPages - 1, p + 1))}
              disabled={filterPage >= totalPages - 1}
            >
              ❯
            </button>

            {/* Page dots */}
            <div className="lp-strip-dots">
              {Array.from({ length: totalPages }).map((_, i) => (
                <div
                  key={i}
                  className={`lp-strip-dot${i === filterPage ? " lp-strip-dot--active" : ""}`}
                />
              ))}
            </div>
          </div>

          {/* ── Controls row ── */}
          <div className="lp-controls">
            {mpLoading && <span className="lp-mp-loading">Loading filters…</span>}
            {mpError   && <span className="lp-mp-error">{mpError}</span>}

            <div className="lp-timer-wrapper">
              <button className="lp-timer-btn" onClick={() => !shooting && setTimerOpen(v => !v)}>
                {timerSecs}s ▾
              </button>
              {timerOpen && (
                <div className="lp-timer-dropdown">
                  {TIMER_OPTIONS.map(t => (
                    <div
                      key={t}
                      className={`lp-timer-option ${t === timerSecs ? "lp-timer-option--active" : ""}`}
                      onClick={() => { setTimerSecs(t); setTimerOpen(false); }}
                    >
                      {t}s
                    </div>
                  ))}
                </div>
              )}
            </div>

            <span className="lp-counter">{photosTaken}/{totalPhotos}</span>
          </div>

          {/* ── Main content row ── */}
          <div className="lp-main">
            <div className="lp-viewport">
              {cameraError ? (
                <div className="lp-placeholder">
                  <span className="lp-placeholder-text">CAMERA</span>
                  <span className="lp-error-text">{cameraError}</span>
                </div>
              ) : (
                <>
                  {!cameraReady && (
                    <div className="lp-placeholder">
                      <span className="lp-placeholder-text">CAMERA</span>
                    </div>
                  )}
                  <video
                    ref={videoRef}
                    className="lp-video"
                    autoPlay playsInline muted
                    style={{ display: cameraReady ? "block" : "none" }}
                  />
                  {/* Overlay canvas — NOT CSS-flipped, mirror is handled per-landmark in JS */}
                  <canvas ref={overlayRef} className="lp-overlay" />
                </>
              )}

              {countdown !== null && (
                <div className="lp-countdown-overlay">
                  {countdown === "•"
                    ? <span className="lp-countdown-gap">• • •</span>
                    : <span key={countdown} className="lp-countdown-num">{countdown}</span>
                  }
                </div>
              )}
              {flash && <div className="lp-flash" />}
            </div>

            {/* Layout strip */}
            <div className="lp-layout-panel">
              <span className="lp-layout-title">Layout</span>
              <div className="lp-strip">
                <div className="lp-strip-top" />
                <div className="lp-strip-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
                  {slots.map((photo, i) => (
                    <div key={i} className={`lp-slot ${photo ? "lp-slot--filled" : "lp-slot--empty"}`}>
                      {photo
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={photo} alt={`Photo ${i + 1}`} className="lp-slot-img" />
                        : <span className="lp-slot-num">{i + 1}</span>
                      }
                    </div>
                  ))}
                </div>
                <div className="lp-strip-footer">
                  <span className="lp-strip-footer-text">OmoideCam</span>
                </div>
              </div>
              <div className="lp-dots">
                {slots.map((photo, i) => (
                  <div key={i} className={`lp-dot ${photo ? "lp-dot--filled" : ""}`} />
                ))}
              </div>
            </div>
          </div>

          <canvas ref={canvasRef} className="lp-canvas" />

          <div className="lp-actions">
            {!allDone && !shooting && (
              <div className="lp-action-portal">
                <button className="lp-snap-btn" onClick={startShooting} disabled={!cameraReady}>
                  Start ▶
                </button>
              </div>
            )}
            {shooting && (
              <div className="lp-action-portal">
                <button className="lp-stop-btn" onClick={stopShooting}>Stop ■</button>
              </div>
            )}
            <div className="lp-action-portal">
              <button
                className="lp-retake-btn"
                onClick={() => { stopShooting(); onRetake(); }}
                disabled={photosTaken === 0}
              >
                Retake
              </button>
            </div>
            <div className="lp-action-portal">
              <button className="lp-confirm-btn" onClick={onConfirm} disabled={photosTaken === 0}>
                Confirm
              </button>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}