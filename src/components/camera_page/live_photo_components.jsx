"use client";

import { useRef, useState, useEffect, useCallback } from "react";

// ─── Filter catalogue ─────────────────────────────────────────────────────────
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

// ─── Adaptive EMA smoother (per-face) ────────────────────────────────────────
// Very stable at rest, snaps fast on big movements, never fidgety.
function smoothLandmarks(prev, next) {
  if (!prev || prev.length !== next.length) return next;

  let totalDist = 0;
  const n = next.length;
  for (let i = 0; i < n; i++) {
    const dx = next[i].x - prev[i].x;
    const dy = next[i].y - prev[i].y;
    totalDist += Math.sqrt(dx * dx + dy * dy);
  }
  const avgVel = totalDist / n;

  // Very low base alpha (0.10) = very heavy smoothing at rest → rock solid.
  // Only speeds up significantly on large deliberate movements (vel > 0.010).
  // This kills micro-jitter almost entirely.
  const alpha = Math.min(1.0, 0.10 + (avgVel / 0.012) * 0.85);

  return next.map((lm, i) => ({
    x: prev[i].x * (1 - alpha) + lm.x * alpha,
    y: prev[i].y * (1 - alpha) + lm.y * alpha,
    z: prev[i].z * (1 - alpha) + lm.z * alpha,
  }));
}

// ─── Head-pose estimation ─────────────────────────────────────────────────────
// Returns yaw only — enough for side-view width compression.
// Roll and pitch are intentionally zeroed: they cause tilt/wobble artifacts
// that look worse than ignoring them.
function getHeadPose(lm) {
  // Use raw (un-mirrored) landmark X so yaw sign is correct.
  // lm[i].x is in [0,1], left=0, right=1 in MediaPipe's frame.
  const lEar = lm[234];  // user's left ear  (landmark left = lm.x low)
  const rEar = lm[454];  // user's right ear (landmark right = lm.x high)

  // Ear Z: more negative = closer to camera.
  // When user turns right → right ear comes forward (more negative z).
  // earDZ > 0 means left ear is closer → user turned left.
  const earDZ = lEar.z - rEar.z;
  const earDX = Math.abs(rEar.x - lEar.x) + 1e-6;
  const yaw   = Math.atan2(earDZ, earDX); // positive = turned left in raw space

  return { yaw };
}

// ─── Affine triangle warp ─────────────────────────────────────────────────────
// Maps a triangle from UV-space (u0..u2, v0..v2 in [0,1]) onto canvas triangle
// (x0..x2, y0..y2 in pixels) by computing a 2D affine transform and applying it
// with ctx.setTransform + clipping.
function drawWarpedTriangle(ctx, img, imgW, imgH,
  [x0, y0], [x1, y1], [x2, y2],
  [u0, v0], [u1, v1], [u2, v2]
) {
  // Solve for the 2×3 affine matrix that maps (u,v)→(x,y):
  //   [x]   [a  b  tx] [u]
  //   [y] = [c  d  ty] [v]
  //                    [1]
  //
  // Using source triangle in pixel coords of the image:
  const sx0 = u0 * imgW, sy0 = v0 * imgH;
  const sx1 = u1 * imgW, sy1 = v1 * imgH;
  const sx2 = u2 * imgW, sy2 = v2 * imgH;

  // Solve linear system: given source→dest triangles
  const denom = (sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1));
  if (Math.abs(denom) < 1e-10) return;

  const a = ((x0 * (sy1 - sy2) + x1 * (sy2 - sy0) + x2 * (sy0 - sy1)) / denom);
  const b = ((x0 * (sx2 - sx1) + x1 * (sx0 - sx2) + x2 * (sx1 - sx0)) / denom);
  const c = ((y0 * (sy1 - sy2) + y1 * (sy2 - sy0) + y2 * (sy0 - sy1)) / denom);
  const d = ((y0 * (sx2 - sx1) + y1 * (sx0 - sx2) + y2 * (sx1 - sx0)) / denom);
  const tx = x0 - a * sx0 - b * sy0;
  const ty = y0 - c * sx0 - d * sy0;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, c, b, d, tx, ty);
  ctx.drawImage(img, 0, 0, imgW, imgH);
  ctx.restore();
}

// ─── Draw image into an arbitrary quad (4 canvas-space corners: tl,tr,br,bl) ──
// Splits into two triangles.  UV layout: tl=(0,0), tr=(1,0), br=(1,1), bl=(0,1).
function drawImageWarped(ctx, img, tl, tr, br, bl) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih) return;

  // Triangle 1: tl→tr→br maps to image top-left→top-right→bottom-right
  drawWarpedTriangle(
    ctx, img, iw, ih,
    [tl.x, tl.y], [tr.x, tr.y], [br.x, br.y],
    [0, 0],        [1, 0],        [1, 1]
  );
  // Triangle 2: tl→br→bl maps to image top-left→bottom-right→bottom-left
  drawWarpedTriangle(
    ctx, img, iw, ih,
    [tl.x, tl.y], [br.x, br.y], [bl.x, bl.y],
    [0, 0],        [1, 1],        [0, 1]
  );
}

// ─── Build a flat axis-aligned quad for the filter ───────────────────────────
// cx, cy    = canvas anchor point
// halfW/H   = half-dimensions of the image in canvas pixels
// yaw       = head turn angle (radians). Compresses width + shifts centre laterally.
// anchorV   = fraction of image height that sits AT cy. 1.0=bottom, 0.5=centre, 0.0=top
//
// No pitch, no roll — keeps filters perfectly level and wobble-free.
// The canvas overlay is NOT mirrored (it draws in raw video pixel space),
// but mp() already mirrors X so all coordinates here are in display space.
function buildQuad(cx, cy, halfW, halfH, yaw, anchorV = 1.0) {
  const fullH = halfH * 2;
  const fullW = halfW * 2;

  // Compress width by cos(yaw) so filter looks narrower when face turns sideways.
  // No lateral shift — cx (faceCx) is already computed from mirrored landmarks
  // and tracks the face centre correctly. Adding a shift causes the mirror bug.
  const cosYaw = Math.max(Math.cos(yaw), 0.10);
  const hw     = (fullW / 2) * cosYaw;

  const topY = -anchorV       * fullH;
  const botY =  (1 - anchorV) * fullH;

  return {
    tl: { x: cx - hw, y: cy + topY },
    tr: { x: cx + hw, y: cy + topY },
    br: { x: cx + hw, y: cy + botY },
    bl: { x: cx - hw, y: cy + botY },
  };
}

// ─── Main per-face filter draw ────────────────────────────────────────────────
function drawFilterForFace(ctx, lm, W, H, filterId, filterImgRef) {
  const filterDef = FILTERS.find(f => f.id === filterId);
  if (!filterDef?.src) return;

  const img = filterImgRef.current[filterId];
  if (!img?.complete || img.naturalWidth === 0) return;

  // mp(): mirrors X to match CSS scaleX(-1) on the video element
  const mp = (i) => ({ x: (1 - lm[i].x) * W, y: lm[i].y * H });

  // ── Face bounding box ──────────────────────────────────────────────────────
  const outlineIdxs = [
    10,338,297,332,284,251,389,356,454,323,361,288,
    397,365,379,378,400,377,152,148,176,149,150,136,
    172,58,132,93,234,127,162,21,54,103,67,109,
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

  // ── Anchor Y positions ─────────────────────────────────────────────────────
  // Landmark 10 is the topmost forehead point in MediaPipe (~top of forehead).
  // faceTop is the highest Y in the outline (also near top of forehead).
  // Use faceTop as the baseline — it's already at the top of the detected face.
  //
  // hairlineY : at faceTop — bottom of ears/hat brim sits here
  // skullTopY : faceTop - small offset — for taller hats (cowboy/pirate/grad)
  // foreheadY : faceTop + 15% faceH — centre of forehead, for dog overlay
  const hairlineY  = faceTop;
  const skullTopY  = faceTop - faceH * 0.05;
  const foreheadY  = faceTop + faceH * 0.15;

  // Left ear in display space: mp() mirrors X, so lm[454] (MediaPipe right ear)
  // becomes screen-left after mirroring — which matches the user's left ear visually
  const leftEarPt = mp(454);

  // ── Yaw from raw (un-mirrored) landmarks ──────────────────────────────────
  const { yaw } = getHeadPose(lm);
  // After mp() mirrors X, a face turning left in display space needs the filter
  // to shift left too. getHeadPose uses raw lm.x so yaw sign already matches
  // display space after mp() mirroring — no extra negation needed.

  const ar = img.naturalWidth / img.naturalHeight || 1;

  const place = (cx, cy, imgW, anchorV = 1.0) => {
    const imgH = imgW / ar;
    const { tl, tr, br, bl } = buildQuad(cx, cy, imgW / 2, imgH / 2, yaw, anchorV);
    drawImageWarped(ctx, img, tl, tr, br, bl);
  };

  // ── Placements ─────────────────────────────────────────────────────────────
  // anchorV=1.0 → bottom of filter image sits at cy, filter grows upward ↑
  // anchorV=0.5 → centre at cy
  // anchorV=0.3 → 30% down the image at cy (top 70% above, bottom 30% below)

  if (filterId === "bunny") {
    place(faceCx, hairlineY, faceW * 1.8, 1.0);

  } else if (filterId === "cat") {
    place(faceCx, hairlineY + faceH * 0.08, faceW * 1.6, 1.0);

  } else if (filterId === "cowboy") {
    // Lower — brim sits at/just below hairline
    place(faceCx, hairlineY + faceH * 0.22, faceW * 2.8, 1.0);

  } else if (filterId === "grad") {
    // Just a bit lower than skull top
    place(faceCx, hairlineY + faceH * 0.05, faceW * 2.4, 1.0);

  } else if (filterId === "pirate") {
    // Lower — hat sits more on the head
    place(faceCx, hairlineY + faceH * 0.18, faceW * 3.0, 1.0);

  } else if (filterId === "dog") {
    place(faceCx, faceTop - faceH * 0.05, faceW * 2.4, 0.30);

  } else if (filterId === "sunflower") {
    const rightEarPt = mp(234);
    place(rightEarPt.x, rightEarPt.y, faceW * 0.55, 0.5);
  }
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function LivePhotoComponents({ layout, photos, onPhotoTaken, onRetake, onConfirm }) {
  const videoRef          = useRef(null);
  const canvasRef         = useRef(null);
  const overlayRef        = useRef(null);
  const streamRef         = useRef(null);
  const timerRef          = useRef(null);
  const rafRef            = useRef(null);
  const faceLandmarkerRef = useRef(null);
  const filterImgRef      = useRef({});

  // ── Per-face smoothing: Map<faceIndex, smoothedLandmarks[]> ─────────────────
  const smoothFaceMapRef  = useRef(new Map());

  const activeFilterRef   = useRef("none");
  const photosRef         = useRef(photos);
  photosRef.current       = photos;
  const timerSecsRef      = useRef(3);

  const [cameraReady,  setCameraReady]  = useState(false);
  const [cameraError,  setCameraError]  = useState(null);
  const [activeFilter, setActiveFilter] = useState("none");
  const [mpReady,      setMpReady]      = useState(false);
  const [mpLoading,    setMpLoading]    = useState(false);
  const [mpError,      setMpError]      = useState(null);
  const [timerSecs,    setTimerSecs]    = useState(3);
  const [timerOpen,    setTimerOpen]    = useState(false);
  const [countdown,    setCountdown]    = useState(null);
  const [flash,        setFlash]        = useState(false);
  const [shooting,     setShooting]     = useState(false);

  activeFilterRef.current = activeFilter;
  timerSecsRef.current    = timerSecs;

  const totalPhotos   = layout.photos;
  const photosTaken   = photos.length;
  const allDone       = photosTaken >= totalPhotos;
  const cols          = layout.cols;
  const slots         = Array.from({ length: totalPhotos }, (_, i) => photos[i] || null);
  const TIMER_OPTIONS = [3, 5, 7, 10];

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

  // ── MediaPipe — up to 4 faces ──────────────────────────────────────────────
  useEffect(() => {
    if (mpReady || mpLoading) return;
    setMpLoading(true);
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
          numFaces: 4,   // ← multi-face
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

  // ── RAF draw loop ──────────────────────────────────────────────────────────
  const drawLoop = useCallback(() => {
    if (!videoRef.current || !overlayRef.current) return;

    const video   = videoRef.current;
    const overlay = overlayRef.current;
    overlay.width  = video.videoWidth  || 640;
    overlay.height = video.videoHeight || 480;
    const ctx = overlay.getContext("2d");
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    const currentFilter = activeFilterRef.current;

    if (faceLandmarkerRef.current && currentFilter !== "none" &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      try {
        const result = faceLandmarkerRef.current.detectForVideo(video, performance.now());

        if (result?.faceLandmarks?.length) {
          const detectedCount = result.faceLandmarks.length;

          // Prune stale face slots if fewer faces now visible
          for (const key of smoothFaceMapRef.current.keys()) {
            if (key >= detectedCount) smoothFaceMapRef.current.delete(key);
          }

          // Smooth + draw each face independently
          result.faceLandmarks.forEach((rawLm, idx) => {
            const prev    = smoothFaceMapRef.current.get(idx) ?? null;
            const smoothed = smoothLandmarks(prev, rawLm);
            smoothFaceMapRef.current.set(idx, smoothed);
            drawFilterForFace(
              ctx,
              smoothed,
              overlay.width,
              overlay.height,
              currentFilter,
              filterImgRef
            );
          });
        } else {
          // No faces detected — keep map so smoothing resumes gracefully
        }
      } catch { /* skip frame */ }
    }

    rafRef.current = requestAnimationFrame(drawLoop);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Start loop once camera is ready ───────────────────────────────────────
  useEffect(() => {
    if (!cameraReady) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(drawLoop);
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

    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    if (activeFilterRef.current !== "none" && overlayRef.current) {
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
  }, [onPhotoTaken, totalPhotos]);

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

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        .lp-scroll-wrapper { width: 100%; height: 100%; overflow-y: auto; overflow-x: hidden; }

        .lp-window {
          background: #cdd6f0; border-radius: 14px; border: 3px solid #8198ed;
          box-shadow: 5px 8px 0px rgba(100,120,190,0.25); font-family: 'Press Start 2P', monospace;
          overflow: visible; width: 100%; max-width: clamp(340px, 96vw, 900px);
          display: flex; flex-direction: column; margin: auto;
        }

        .lp-titlebar {
          background: #8198ed; padding: 7px 10px;
          display: flex; align-items: center; justify-content: space-between;
          border-bottom: 2.5px solid #8198ed; flex-shrink: 0; border-radius: 11px 11px 0 0;
        }
        .lp-titlebar-title { font-size: clamp(0.5rem, 3vw, 0.85rem); color: #fff; letter-spacing: 1px; }
        .lp-titlebar-buttons { display: flex; gap: 4px; }
        .lp-btn-win {
          width: clamp(20px, 5vw, 28px); height: clamp(20px, 5vw, 28px);
          background: #d4dcf7; border: 2px solid #9aaae0; color: #8198ed;
          font-size: clamp(0.28rem, 1.5vw, 0.45rem); cursor: default;
          display: flex; align-items: center; justify-content: center;
          border-radius: 4px; font-family: 'Press Start 2P', monospace; padding: 0; flex-shrink: 0;
        }

        .lp-body {
          background: #EFEFFF; padding: clamp(7px, 2vw, 12px);
          display: flex; flex-direction: column; gap: clamp(6px, 1.8vw, 10px);
          border-radius: 0 0 11px 11px;
        }

        .lp-filter-strip-row { display: flex; flex-direction: row; align-items: center; gap: clamp(5px, 1.5vw, 10px); overflow: hidden; }
        .lp-filter-slots-wrapper { flex: 1; min-width: 0; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; scrollbar-color: #8198ed #e8ecfa; padding: 4px 0; }
        .lp-filter-slots-wrapper::-webkit-scrollbar { height: 6px; }
        .lp-filter-slots-wrapper::-webkit-scrollbar-track { background: #e8ecfa; border-radius: 3px; }
        .lp-filter-slots-wrapper::-webkit-scrollbar-thumb { background: #8198ed; border-radius: 3px; }
        .lp-filter-slots { display: flex; flex-direction: row; gap: clamp(5px, 1.5vw, 10px); align-items: center; padding: 2px; }
        .lp-filter-slot {
          flex-shrink: 0; width: clamp(60px, 8vw, 80px); height: clamp(60px, 8vw, 80px);
          border: 2.5px solid #8198ed; border-radius: 8px; background: #e8ecfa; cursor: pointer;
          display: flex; align-items: center; justify-content: center; overflow: hidden;
          transition: border-color 0.15s, background 0.15s, transform 0.12s, box-shadow 0.12s;
          padding: 0; -webkit-tap-highlight-color: transparent;
        }
        .lp-filter-slot:hover, .lp-filter-slot:active { background: #d4dcf7; border-color: #5b6fbc; transform: translateY(-2px); }
        .lp-filter-slot--active { border-color: #5b6fbc; background: #cdd6f0; box-shadow: 0 3px 0px #5b6fbc; transform: translateY(-2px); }
        .lp-filter-slot--none { font-family: 'Press Start 2P', monospace; font-size: clamp(0.7rem, 3vw, 1rem); color: #8198ed; }
        .lp-filter-slot img { width: 82%; height: 82%; object-fit: contain; pointer-events: none; display: block; }

        .lp-controls { display: flex; flex-direction: row; align-items: center; gap: clamp(8px, 2vw, 16px); flex-wrap: wrap; }
        .lp-timer-wrapper { position: relative; }
        .lp-timer-btn { font-family: 'Press Start 2P', monospace; font-size: clamp(0.42rem, 2vw, 0.55rem); color: #8198ed; background: #d4dcf7; border: 2px solid #8198ed; border-radius: 5px; padding: clamp(5px, 1.2vw, 8px) clamp(8px, 2vw, 14px); cursor: pointer; display: flex; align-items: center; gap: 5px; white-space: nowrap; }
        .lp-timer-btn:hover { background: #c4cef5; }
        .lp-timer-dropdown { position: absolute; top: calc(100% + 4px); left: 0; background: #fff; border: 2px solid #8198ed; border-radius: 5px; overflow: hidden; z-index: 200; box-shadow: 3px 4px 0px rgba(100,120,190,0.2); }
        .lp-timer-option { font-family: 'Press Start 2P', monospace; font-size: clamp(0.38rem, 1.8vw, 0.5rem); color: #8198ed; padding: clamp(7px, 1.5vw, 10px) clamp(10px, 2vw, 16px); cursor: pointer; white-space: nowrap; }
        .lp-timer-option:hover { background: #efefff; }
        .lp-timer-option--active { background: #d4dcf7; }
        .lp-counter { font-size: clamp(0.38rem, 1.8vw, 0.5rem); color: #8792C4; letter-spacing: 1px; margin-left: auto; }
        .lp-mp-loading { font-size: clamp(0.32rem, 1.5vw, 0.42rem); color: #a8b4e0; letter-spacing: 1px; padding: 3px 8px; border: 1.5px dashed #a8b4e0; border-radius: 4px; animation: lpBlink 1s ease-in-out infinite; }
        .lp-mp-error { font-size: clamp(0.32rem, 1.5vw, 0.42rem); color: #ed8181; padding: 3px 8px; border: 1.5px dashed #ed8181; border-radius: 4px; }
        @keyframes lpBlink { 0%,100%{opacity:1} 50%{opacity:0.35} }

        .lp-main { display: flex; flex-direction: row; gap: clamp(6px, 1.5vw, 14px); align-items: flex-start; }

        .lp-viewport { position: relative; flex: 1; aspect-ratio: 4 / 3; background: #c8d0f0; border-radius: 8px; overflow: hidden; border: 2px solid #8198ed; min-width: 0; }
        .lp-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
        .lp-overlay { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 5; }
        .lp-placeholder { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 8px; }
        .lp-placeholder-text { font-size: clamp(0.7rem, 4vw, 1.4rem); color: #8198ed; letter-spacing: 3px; opacity: 0.5; }
        .lp-error-text { font-size: clamp(0.3rem, 1.5vw, 0.5rem); color: #ed8181; text-align: center; padding: 0 12px; }
        .lp-countdown-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.28); z-index: 10; }
        .lp-countdown-num { font-size: clamp(3rem, 14vw, 6rem); color: #fff; text-shadow: 0 3px 0px #8198ed; animation: lpCountPulse 0.85s ease-out; }
        .lp-countdown-gap { font-size: clamp(1.2rem, 5vw, 2.5rem); color: #fff; opacity: 0.6; letter-spacing: 5px; animation: lpGapFade 0.3s ease-out; }
        @keyframes lpCountPulse { 0%{transform:scale(1.5);opacity:0.3} 100%{transform:scale(1);opacity:1} }
        @keyframes lpGapFade { 0%{opacity:0;transform:scale(0.8)} 100%{opacity:0.6;transform:scale(1)} }
        .lp-flash { position: absolute; inset: 0; background: #fff; z-index: 20; pointer-events: none; animation: lpFlashFade 0.28s ease-out forwards; }
        @keyframes lpFlashFade { 0%{opacity:1} 100%{opacity:0} }
        .lp-canvas { display: none; }

        .lp-layout-panel { width: clamp(110px, 14vw, 200px); display: flex; flex-direction: column; align-items: center; gap: 5px; flex-shrink: 0; }
        .lp-layout-title { font-size: clamp(0.32rem, 1.4vw, 0.55rem); color: #5b7fcb; letter-spacing: 2px; text-shadow: 0 2px 0px #a8c4f0; }
        .lp-strip { width: 100%; background: #fff; box-shadow: 0 2px 8px rgba(100,120,190,0.12); display: flex; flex-direction: column; overflow: hidden; }
        .lp-strip-top { height: clamp(3px, 0.5vw, 6px); background: #fff; }
        .lp-strip-grid { display: grid; gap: clamp(2px, 0.4vw, 4px); background: #e0e4f0; margin: 0 clamp(3px, 0.5vw, 6px); }
        .lp-slot { position: relative; width: 100%; aspect-ratio: 3 / 2; background: #e8eaf6; overflow: hidden; }
        .lp-slot--empty { animation: lpSlotPulse 2s ease-in-out infinite; }
        @keyframes lpSlotPulse { 0%,100%{background:#e8eaf6} 50%{background:#d4d8f0} }
        .lp-slot--filled { animation: lpSlotFill 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }
        @keyframes lpSlotFill { 0%{transform:scale(0.85);opacity:0.5} 100%{transform:scale(1);opacity:1} }
        .lp-slot-img { width: 100%; height: 100%; object-fit: cover; }
        .lp-slot-num { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: clamp(0.32rem, 1.2vw, 0.55rem); color: #b0b8d8; }
        .lp-strip-footer { height: clamp(8px, 1.4vw, 16px); background: #fff; display: flex; align-items: center; justify-content: center; }
        .lp-strip-footer-text { font-size: clamp(0.1rem, 0.4vw, 0.22rem); color: #8198ed; letter-spacing: 1px; white-space: nowrap; }
        .lp-dots { display: flex; gap: 4px; justify-content: center; flex-wrap: wrap; }
        .lp-dot { width: clamp(4px, 1vw, 7px); height: clamp(4px, 1vw, 7px); border-radius: 50%; background: #c8d0f0; transition: background 0.2s, transform 0.2s; }
        .lp-dot--filled { background: #8198ed; transform: scale(1.25); }

        .lp-actions { display: flex; flex-direction: row; justify-content: center; gap: clamp(8px, 2vw, 16px); flex-wrap: wrap; }
        .lp-action-portal { background: #fff; clip-path: polygon(6px 0%,calc(100% - 6px) 0%,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0% calc(100% - 6px),0% 6px); padding: 4px; display: inline-block; }
        @keyframes lpBtnPop { 0%{transform:scale(1)} 40%{transform:scale(0.88)} 70%{transform:scale(1.1)} 100%{transform:scale(1)} }
        .lp-action-portal:active { animation: lpBtnPop 0.22s ease-out forwards; }
        .lp-snap-btn,.lp-stop-btn,.lp-retake-btn,.lp-confirm-btn {
          font-family: 'Press Start 2P', monospace; font-size: clamp(0.5rem, 2.5vw, 0.78rem);
          color: #fff; border: none; cursor: pointer;
          padding: clamp(8px, 2vw, 13px) clamp(12px, 3vw, 22px); letter-spacing: 1px;
          clip-path: polygon(5px 0%,calc(100% - 5px) 0%,100% 5px,100% calc(100% - 5px),calc(100% - 5px) 100%,5px 100%,0% calc(100% - 5px),0% 5px);
          white-space: nowrap; transition: background 0.08s, transform 0.08s; -webkit-tap-highlight-color: transparent;
        }
        .lp-snap-btn    { background: #8198ed; box-shadow: 3px 3px 0px #5b6fbc; }
        .lp-snap-btn:hover:not(:disabled) { background: #7088e0; transform: translate(-1px,-1px); }
        .lp-snap-btn:disabled { opacity: 0.35; cursor: default; }
        .lp-stop-btn    { background: #ed9898; box-shadow: 3px 3px 0px #bc7070; }
        .lp-stop-btn:hover { background: #e08080; transform: translate(-1px,-1px); }
        .lp-retake-btn  { background: #a8b8ed; box-shadow: 3px 3px 0px #7088bc; }
        .lp-retake-btn:hover:not(:disabled) { background: #8fa8e0; transform: translate(-1px,-1px); }
        .lp-retake-btn:disabled { opacity: 0.35; cursor: default; }
        .lp-confirm-btn { background: #8198ed; box-shadow: 3px 3px 0px #5b6fbc; }
        .lp-confirm-btn:hover:not(:disabled) { background: #7088e0; transform: translate(-1px,-1px); }
        .lp-confirm-btn:disabled { opacity: 0.35; cursor: default; }

        @media (max-width: 600px) {
          .lp-window { max-width: 100%; border-radius: 10px; }
          .lp-main { flex-direction: column; gap: 10px; }
          .lp-viewport { aspect-ratio: 3 / 4; width: 100%; }
          .lp-layout-panel { width: 100%; flex-direction: row; align-items: center; gap: 8px; }
          .lp-layout-title { writing-mode: horizontal-tb; font-size: 0.38rem; flex-shrink: 0; }
          .lp-strip { flex: 1; flex-direction: row; }
          .lp-strip-top { width: clamp(3px, 0.8vw, 6px); height: auto; }
          .lp-strip-grid { grid-template-columns: repeat(${totalPhotos}, 1fr) !important; grid-template-rows: 1fr; margin: clamp(2px, 0.5vw, 4px) 0; flex: 1; }
          .lp-slot { aspect-ratio: 3 / 2; }
          .lp-strip-footer { display: none; }
          .lp-dots { flex-direction: row; gap: 5px; flex-shrink: 0; }
          .lp-dot { width: 7px; height: 7px; }
          .lp-filter-slot { width: clamp(56px, 18vw, 72px); height: clamp(56px, 18vw, 72px); }
          .lp-counter { font-size: 0.48rem; }
          .lp-timer-btn { font-size: 0.44rem; }
          .lp-actions { gap: 10px; }
          .lp-snap-btn,.lp-stop-btn,.lp-retake-btn,.lp-confirm-btn { font-size: 0.55rem; padding: 11px 16px; }
        }
        @media (max-width: 380px) {
          .lp-filter-slot { width: clamp(48px, 20vw, 60px); height: clamp(48px, 20vw, 60px); }
        }
      `}</style>

      <div className="lp-scroll-wrapper">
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
            {/* Filter strip */}
            <div className="lp-filter-strip-row">
              <div className="lp-filter-slots-wrapper">
                <div className="lp-filter-slots">
                  {FILTERS.map(f => (
                    <button
                      key={f.id}
                      className={`lp-filter-slot${f.id === "none" ? " lp-filter-slot--none" : ""}${activeFilter === f.id ? " lp-filter-slot--active" : ""}`}
                      onClick={() => setActiveFilter(f.id)}
                      title={f.label}
                    >
                      {f.src
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={f.src} alt={f.label} />
                        : <span>✕</span>}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Controls row */}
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

            {/* Main area: viewport + layout panel */}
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
                      autoPlay
                      playsInline
                      muted
                      style={{ display: cameraReady ? "block" : "none" }}
                    />
                    {/* Overlay canvas renders all filter quads — always present */}
                    <canvas ref={overlayRef} className="lp-overlay" />
                  </>
                )}
                {countdown !== null && (
                  <div className="lp-countdown-overlay">
                    {countdown === "•"
                      ? <span className="lp-countdown-gap">• • •</span>
                      : <span key={countdown} className="lp-countdown-num">{countdown}</span>}
                  </div>
                )}
                {flash && <div className="lp-flash" />}
              </div>

              {/* Layout strip + dots */}
              <div className="lp-layout-panel">
                <span className="lp-layout-title">Layout</span>
                <div className="lp-strip">
                  <div className="lp-strip-top" />
                  <div
                    className="lp-strip-grid"
                    style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
                  >
                    {slots.map((photo, i) => (
                      <div key={i} className={`lp-slot ${photo ? "lp-slot--filled" : "lp-slot--empty"}`}>
                        {photo
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={photo} alt={`Photo ${i + 1}`} className="lp-slot-img" />
                          : <span className="lp-slot-num">{i + 1}</span>}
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

            {/* Hidden capture canvas */}
            <canvas ref={canvasRef} className="lp-canvas" />

            {/* Action buttons */}
            <div className="lp-actions">
              {!allDone && !shooting && (
                <div className="lp-action-portal">
                  <button
                    className="lp-snap-btn"
                    onClick={startShooting}
                    disabled={!cameraReady}
                  >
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
                <button
                  className="lp-confirm-btn"
                  onClick={onConfirm}
                  disabled={photosTaken === 0}
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}