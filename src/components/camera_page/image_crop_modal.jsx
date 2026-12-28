"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";

const DEFAULT_CROP_ASPECT = 3 / 2;
const DEFAULT_EXPORT_W = 1200;
const DEFAULT_EXPORT_H = 800;

/**
 * Interactive Zoom & Drag Image Cropper Modal.
 * Works for both 3:2 photo slots and custom strip background aspect ratios.
 * Supports mouse drag + wheel on desktop and 1-finger drag + 2-finger pinch + slider on mobile.
 */
export default function ImageCropModal({
  src,
  initialCrop = null,
  aspectRatio = DEFAULT_CROP_ASPECT,
  exportWidth = DEFAULT_EXPORT_W,
  exportHeight = DEFAULT_EXPORT_H,
  title = "Crop Photo",
  subtitle = null,
  confirmLabel = "Apply Crop",
  skipLabel = null,
  onConfirm,
  onSkip,
  onCancel,
}) {
  const frameRef = useRef(null);
  const imgRef = useRef(null);
  const pointersRef = useRef(new Map());
  const dragStartRef = useRef(null);
  const pinchStartRef = useRef(null);

  const [imgSize, setImgSize] = useState(null); // { w, h }
  const [frameSize, setFrameSize] = useState({ w: 360, h: 240 });
  const [zoom, setZoom] = useState(initialCrop?.zoom ?? 1);
  const [offset, setOffset] = useState({
    x: initialCrop?.x ?? 0,
    y: initialCrop?.y ?? 0,
  });
  const [exporting, setExporting] = useState(false);

  // Measure the crop frame box and keep it updated on resize
  useEffect(() => {
    const updateFrame = () => {
      if (!frameRef.current) return;
      const rect = frameRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height });
      }
    };
    updateFrame();
    window.addEventListener("resize", updateFrame);
    return () => window.removeEventListener("resize", updateFrame);
  }, []);

  // Compute rendered image dimensions at zoom = 1 so it covers the 3:2 frame completely
  const getBaseDisplaySize = useCallback(
    (natW, natH, fw, fh) => {
      const imgRatio = natW / natH;
      const frameRatio = fw / fh;
      if (imgRatio > frameRatio) {
        return { w: fh * imgRatio, h: fh };
      }
      return { w: fw, h: fw / imgRatio };
    },
    []
  );

  // Clamp offset (in normalized fraction of frame width/height) so no empty gap ever shows
  const clampOffset = useCallback(
    (nx, ny, nextZoom, nat = imgSize, fs = frameSize) => {
      if (!nat) return { x: 0, y: 0 };
      const base = getBaseDisplaySize(nat.w, nat.h, fs.w, fs.h);
      const scaledW = base.w * nextZoom;
      const scaledH = base.h * nextZoom;
      const maxPxX = Math.max(0, (scaledW - fs.w) / 2);
      const maxPxY = Math.max(0, (scaledH - fs.h) / 2);
      const maxFracX = fs.w > 0 ? maxPxX / fs.w : 0;
      const maxFracY = fs.h > 0 ? maxPxY / fs.h : 0;
      return {
        x: Math.max(-maxFracX, Math.min(maxFracX, nx)),
        y: Math.max(-maxFracY, Math.min(maxFracY, ny)),
      };
    },
    [imgSize, frameSize, getBaseDisplaySize]
  );

  const handleZoomChange = useCallback(
    (nextZoomRaw) => {
      const nextZoom = Math.max(1, Math.min(3, Math.round(nextZoomRaw * 100) / 100));
      setZoom(nextZoom);
      setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
    },
    [clampOffset]
  );

  function handlePointerDown(e) {
    if (!frameRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        startOffset: { ...offset },
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), startZoom: zoom };
      dragStartRef.current = null;
    }
  }

  function handlePointerMove(e) {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / pinchStartRef.current.dist;
      handleZoomChange(pinchStartRef.current.startZoom * ratio);
      return;
    }

    if (pointersRef.current.size === 1 && dragStartRef.current && frameSize.w > 0 && frameSize.h > 0) {
      const dx = (e.clientX - dragStartRef.current.clientX) / frameSize.w;
      const dy = (e.clientY - dragStartRef.current.clientY) / frameSize.h;
      const next = clampOffset(
        dragStartRef.current.startOffset.x + dx,
        dragStartRef.current.startOffset.y + dy,
        zoom
      );
      setOffset(next);
    }
  }

  function handlePointerUp(e) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      dragStartRef.current = {
        clientX: remaining.x,
        clientY: remaining.y,
        startOffset: { ...offset },
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      pinchStartRef.current = null;
    }
  }

  function handleWheel(e) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    handleZoomChange(zoom + delta);
  }

  function handleReset() {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }

  function handleApply() {
    const img = imgRef.current;
    if (!img || !imgSize || exporting) return;
    setExporting(true);

    try {
      const outW = Math.max(1, Math.round(exportWidth));
      const outH = Math.max(1, Math.round(exportHeight));
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, outW, outH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Same cover + zoom + normalized offset math used in the live preview
      const base = getBaseDisplaySize(imgSize.w, imgSize.h, outW, outH);
      const drawW = base.w * zoom;
      const drawH = base.h * zoom;
      const drawX = (outW - drawW) / 2 + offset.x * outW;
      const drawY = (outH - drawH) / 2 + offset.y * outH;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const croppedDataUrl = canvas.toDataURL("image/jpeg", 0.88);
      canvas.width = 0;
      canvas.height = 0;

      onConfirm({
        croppedSrc: croppedDataUrl,
        crop: { zoom, x: offset.x, y: offset.y },
      });
    } finally {
      setExporting(false);
    }
  }

  if (typeof document === "undefined") return null;

  const base = imgSize
    ? getBaseDisplaySize(imgSize.w, imgSize.h, frameSize.w, frameSize.h)
    : { w: frameSize.w, h: frameSize.h };
  const dispW = base.w * zoom;
  const dispH = base.h * zoom;
  const tx = offset.x * frameSize.w;
  const ty = offset.y * frameSize.h;

  const isPortraitFrame = aspectRatio < 1;

  return createPortal(
    <>
      <style>{`
        .icm-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(56, 72, 138, 0.58);
          backdrop-filter: blur(5px);
          -webkit-backdrop-filter: blur(5px);
          z-index: 2000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }

        .icm-modal {
          background: #ffffff;
          border: 3px solid #8198ed;
          border-radius: 16px;
          box-shadow: 0 14px 48px rgba(56, 72, 138, 0.35);
          width: min(94vw, 520px);
          max-height: 92dvh;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          font-family: var(--font-geist-sans), system-ui, sans-serif;
        }

        .icm-header {
          background: #8198ed;
          padding: 12px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .icm-title {
          font-family: 'Press Start 2P', monospace;
          font-size: clamp(0.65rem, 2vw, 0.9rem);
          color: #ffffff;
          margin: 0;
          letter-spacing: 1px;
        }

        .icm-close {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: 2px solid #c4d0f8;
          background: #eef2ff;
          color: #5b7fcb;
          font-weight: 700;
          font-size: 1rem;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .icm-close:hover {
          background: #ffe8e8;
          border-color: #f0a0a0;
          color: #d64545;
        }

        .icm-body {
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          background: #f5f7ff;
        }

        .icm-subtitle {
          margin: 0;
          font-size: 0.92rem;
          font-weight: 600;
          color: #3f528f;
          text-align: center;
        }

        .icm-stage-wrap {
          width: 100%;
          display: flex;
          justify-content: center;
        }

        .icm-frame {
          position: relative;
          width: ${isPortraitFrame ? "auto" : "100%"};
          height: ${isPortraitFrame ? "min(46dvh, 400px)" : "auto"};
          max-width: min(86vw, 460px);
          aspect-ratio: ${aspectRatio};
          background: #1a2140;
          border: 3px solid #5b7fcb;
          border-radius: 10px;
          overflow: hidden;
          cursor: grab;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
        }

        .icm-frame:active {
          cursor: grabbing;
        }

        .icm-img {
          position: absolute;
          top: 50%;
          left: 50%;
          max-width: none;
          max-height: none;
          pointer-events: none;
          user-select: none;
          will-change: transform;
        }

        .icm-grid {
          position: absolute;
          inset: 0;
          pointer-events: none;
          background-image:
            linear-gradient(to right, rgba(255,255,255,0.32) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.32) 1px, transparent 1px);
          background-size: 33.333% 33.333%;
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.4);
        }

        .icm-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          background: #ffffff;
          border: 2px solid #d4dcf7;
          border-radius: 10px;
          padding: 10px 10px;
          box-sizing: border-box;
        }

        .icm-zoom-btn {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: 2px solid #8198ed;
          background: #eef2ff;
          color: #4660b8;
          font-size: 1.15rem;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .icm-zoom-btn:hover {
          background: #dbe4ff;
        }

        .icm-slider {
          flex: 1 1 100px;
          min-width: 0;
          accent-color: #6b84e6;
          height: 6px;
          cursor: pointer;
        }

        .icm-zoom-val {
          font-size: 0.85rem;
          font-weight: 700;
          color: #3f528f;
          min-width: 38px;
          text-align: right;
        }

        .icm-reset-btn {
          border: 2px solid #c4d0f8;
          background: #f5f7ff;
          color: #4b5fa0;
          border-radius: 8px;
          padding: 5px 9px;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          flex-shrink: 0;
        }

        .icm-reset-btn:hover {
          background: #e3eaff;
        }

        .icm-hint {
          margin: 0;
          font-size: 0.85rem;
          color: #516299;
          text-align: center;
        }

        .icm-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: 10px;
          padding-top: 4px;
        }

        .icm-btn {
          border: none;
          border-radius: 10px;
          padding: 11px 18px;
          font-size: 0.92rem;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.08s, background 0.12s;
        }

        .icm-btn--ghost {
          background: #e2e8fa;
          color: #3f528f;
        }

        .icm-btn--ghost:hover {
          background: #d2dbf7;
        }

        .icm-btn--primary {
          background: #6c84e8;
          color: #ffffff;
          box-shadow: 0 3px 0 #4f64bd;
        }

        .icm-btn--primary:hover:not(:disabled) {
          background: #5b75e0;
        }

        .icm-btn--primary:disabled {
          opacity: 0.5;
          cursor: default;
        }
      `}</style>

      <div className="icm-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onCancel?.(); }}>
        <div className="icm-modal" role="dialog" aria-modal="true" aria-label={title}>
          <div className="icm-header">
            <h3 className="icm-title">{title}</h3>
            <button type="button" className="icm-close" onClick={onCancel} aria-label="Close cropper">
              ✕
            </button>
          </div>

          <div className="icm-body">
            {subtitle && <p className="icm-subtitle">{subtitle}</p>}

            <div className="icm-stage-wrap">
              <div
                ref={frameRef}
                className="icm-frame"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imgRef}
                  src={src}
                  alt="Crop preview"
                  className="icm-img"
                  draggable={false}
                  onLoad={(e) => {
                    const nat = {
                      w: e.currentTarget.naturalWidth,
                      h: e.currentTarget.naturalHeight,
                    };
                    setImgSize(nat);
                    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nat, frameSize));
                  }}
                  style={{
                    width: `${dispW}px`,
                    height: `${dispH}px`,
                    transform: `translate(-50%, -50%) translate(${tx}px, ${ty}px)`,
                  }}
                />
                <div className="icm-grid" />
              </div>
            </div>

            <div className="icm-controls">
              <button
                type="button"
                className="icm-zoom-btn"
                onClick={() => handleZoomChange(zoom - 0.15)}
                aria-label="Zoom out"
              >
                −
              </button>
              <input
                type="range"
                min="1"
                max="3"
                step="0.02"
                value={zoom}
                onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                className="icm-slider"
                aria-label="Zoom level"
              />
              <button
                type="button"
                className="icm-zoom-btn"
                onClick={() => handleZoomChange(zoom + 0.15)}
                aria-label="Zoom in"
              >
                +
              </button>
              <span className="icm-zoom-val">{zoom.toFixed(1)}x</span>
              <button type="button" className="icm-reset-btn" onClick={handleReset}>
                Reset
              </button>
            </div>

            <p className="icm-hint">Drag to reposition · Pinch, scroll, or slide to zoom</p>

            <div className="icm-actions">
              {skipLabel && onSkip && (
                <button type="button" className="icm-btn icm-btn--ghost" onClick={onSkip}>
                  {skipLabel}
                </button>
              )}
              <button type="button" className="icm-btn icm-btn--ghost" onClick={onCancel}>
                Cancel
              </button>
              <button
                type="button"
                className="icm-btn icm-btn--primary"
                onClick={handleApply}
                disabled={!imgSize || exporting}
              >
                {exporting ? "Cropping..." : confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
