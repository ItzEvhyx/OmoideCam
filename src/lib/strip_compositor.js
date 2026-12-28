// Cross-browser photo strip canvas compositor & download helper.
// Fixes mobile blank strips, iOS Safari ctx.filter gaps, background aspect stretching,
// webfont timing, 2-column strip proportions, and synchronous blob URL revocation bugs.

import { getFilterCss, getFilterOps } from "@/lib/filters";
import { getStickerSrc } from "@/lib/stickers_catalog";
import { applyPhotoAdjustmentsToCtx, hasActiveAdjustments } from "@/lib/photo_adjustments";

const COPIES = 4;

const ZONES = [
  { top: 4, left: 4 },
  { top: 4, left: 96 },
  { top: 96, left: 4 },
  { top: 96, left: 96 },
  { top: 50, left: 4 },
  { top: 50, left: 96 },
];

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function strToSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function getStickerPlacements(stickerId) {
  const rand = seededRandom(strToSeed(stickerId));
  const shuffled = [...ZONES].sort(() => rand() - 0.5);
  return shuffled.slice(0, COPIES).map((zone) => ({
    top: zone.top + (rand() - 0.5) * 6,
    left: zone.left + (rand() - 0.5) * 6,
    rotate: -40 + rand() * 80,
    scale: 1.0,
  }));
}

let cachedCtxFilterSupport = null;

function supportsCanvasFilter() {
  if (cachedCtxFilterSupport !== null) return cachedCtxFilterSupport;
  try {
    const c = document.createElement("canvas");
    c.width = 2;
    c.height = 2;
    const ctx = c.getContext("2d");
    if (!ctx || typeof ctx.filter !== "string") {
      cachedCtxFilterSupport = false;
      return false;
    }
    ctx.fillStyle = "#ff0000";
    ctx.filter = "grayscale(1)";
    ctx.fillRect(0, 0, 2, 2);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    // If grayscale(1) actually worked, R, G, and B channels will be roughly equal
    cachedCtxFilterSupport = Math.abs(data[0] - data[1]) < 10 && Math.abs(data[1] - data[2]) < 10;
    c.width = 0;
    c.height = 0;
  } catch {
    cachedCtxFilterSupport = false;
  }
  return cachedCtxFilterSupport;
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

// Pure JS pixel-level filter fallback for browsers where ctx.filter is ignored (e.g. older iOS Safari)
function applyPixelFilters(ctx, w, h, ops) {
  if (!ops || Object.keys(ops).length === 0) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const hueRad = ops.hueRotate ? (ops.hueRotate * Math.PI) / 180 : 0;
  const cosH = Math.cos(hueRad);
  const sinH = Math.sin(hueRad);

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (ops.grayscale) {
      const amt = ops.grayscale;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = r * (1 - amt) + lum * amt;
      g = g * (1 - amt) + lum * amt;
      b = b * (1 - amt) + lum * amt;
    }

    if (ops.sepia) {
      const amt = ops.sepia;
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = r * (1 - amt) + sr * amt;
      g = g * (1 - amt) + sg * amt;
      b = b * (1 - amt) + sb * amt;
    }

    if (ops.saturate !== undefined) {
      const s = ops.saturate;
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = lum + (r - lum) * s;
      g = lum + (g - lum) * s;
      b = lum + (b - lum) * s;
    }

    if (ops.hueRotate) {
      const nr =
        r * (0.213 + cosH * 0.787 - sinH * 0.213) +
        g * (0.715 - cosH * 0.715 - sinH * 0.715) +
        b * (0.072 - cosH * 0.072 + sinH * 0.928);
      const ng =
        r * (0.213 - cosH * 0.213 + sinH * 0.143) +
        g * (0.715 + cosH * 0.285 + sinH * 0.14) +
        b * (0.072 - cosH * 0.072 - sinH * 0.283);
      const nb =
        r * (0.213 - cosH * 0.213 - sinH * 0.787) +
        g * (0.715 - cosH * 0.715 + sinH * 0.715) +
        b * (0.072 + cosH * 0.928 + sinH * 0.072);
      r = nr;
      g = ng;
      b = nb;
    }

    if (ops.brightness !== undefined) {
      r *= ops.brightness;
      g *= ops.brightness;
      b *= ops.brightness;
    }

    if (ops.contrast !== undefined) {
      const c = ops.contrast;
      r = (r - 128) * c + 128;
      g = (g - 128) * c + 128;
      b = (b - 128) * c + 128;
    }

    d[i] = clampByte(r);
    d[i + 1] = clampByte(g);
    d[i + 2] = clampByte(b);
  }

  ctx.putImageData(imgData, 0, 0);
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new window.Image();
    // Never set crossOrigin on data:, blob:, or same-origin relative paths
    if (!src.startsWith("data:") && !src.startsWith("blob:") && !src.startsWith("/")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Already loaded via onload
      }
      resolve(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCover(ctx, img, dx, dy, dw, dh) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = dw / dh;
  let sw, sh, sx, sy;
  if (imgRatio > targetRatio) {
    sh = img.naturalHeight;
    sw = sh * targetRatio;
    sy = 0;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sw = img.naturalWidth;
    sh = sw / targetRatio;
    sx = 0;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

export function drawFilteredSlot(targetCtx, img, x, y, slotW, slotH, filterId, adjustments = null) {
  const cssFilter = getFilterCss(filterId);
  const ops = getFilterOps(filterId);
  const needsFilter = Boolean(filterId && filterId !== "none" && (cssFilter || Object.keys(ops).length > 0));
  const needsAdj = hasActiveAdjustments(adjustments);

  if (!needsFilter && !needsAdj) {
    drawCover(targetCtx, img, x, y, slotW, slotH);
    return;
  }

  const tmp = document.createElement("canvas");
  tmp.width = Math.max(1, Math.round(slotW));
  tmp.height = Math.max(1, Math.round(slotH));
  const tctx = tmp.getContext("2d");

  if (!needsFilter) {
    drawCover(tctx, img, 0, 0, tmp.width, tmp.height);
  } else if (ops.pixelate) {
    // Crisp pixelation: downscale then upscale without smoothing
    const block = ops.pixelate;
    const smallW = Math.max(8, Math.round(tmp.width / block));
    const smallH = Math.max(8, Math.round(tmp.height / block));
    const tiny = document.createElement("canvas");
    tiny.width = smallW;
    tiny.height = smallH;
    const tinyCtx = tiny.getContext("2d");
    if (supportsCanvasFilter() && cssFilter) {
      tinyCtx.filter = cssFilter;
    }
    drawCover(tinyCtx, img, 0, 0, smallW, smallH);
    if (!supportsCanvasFilter()) {
      applyPixelFilters(tinyCtx, smallW, smallH, ops);
    }
    tctx.imageSmoothingEnabled = false;
    tctx.drawImage(tiny, 0, 0, smallW, smallH, 0, 0, tmp.width, tmp.height);
    tiny.width = 0;
    tiny.height = 0;
  } else if (supportsCanvasFilter() && cssFilter) {
    tctx.filter = cssFilter;
    drawCover(tctx, img, 0, 0, tmp.width, tmp.height);
    tctx.filter = "none";
  } else {
    drawCover(tctx, img, 0, 0, tmp.width, tmp.height);
    if (ops.blur) {
      const blurCanvas = document.createElement("canvas");
      blurCanvas.width = Math.max(16, Math.round(tmp.width / 6));
      blurCanvas.height = Math.max(16, Math.round(tmp.height / 6));
      const bctx = blurCanvas.getContext("2d");
      bctx.imageSmoothingEnabled = true;
      bctx.drawImage(tmp, 0, 0, blurCanvas.width, blurCanvas.height);
      tctx.imageSmoothingEnabled = true;
      tctx.drawImage(blurCanvas, 0, 0, blurCanvas.width, blurCanvas.height, 0, 0, tmp.width, tmp.height);
      blurCanvas.width = 0;
      blurCanvas.height = 0;
    } else {
      applyPixelFilters(tctx, tmp.width, tmp.height, ops);
    }
  }

  if (needsAdj) {
    applyPhotoAdjustmentsToCtx(tctx, tmp.width, tmp.height, adjustments);
  }

  targetCtx.drawImage(tmp, x, y, slotW, slotH);
  tmp.width = 0;
  tmp.height = 0;
}

function getFooterFont(translationId, scale) {
  if (["ko", "zh", "ja"].includes(translationId)) {
    const size = Math.round(18 * scale);
    return `700 ${size}px 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC', sans-serif`;
  }
  if (translationId === "bay") {
    const size = Math.round(20 * scale);
    return `700 ${size}px 'Noto Sans Tagalog', sans-serif`;
  }
  const size = Math.round(11 * scale);
  return `${size}px 'Press Start 2P', monospace`;
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    const fallbackToDataUrl = () => {
      try {
        const dataUrl = canvas.toDataURL("image/png");
        if (!dataUrl || !dataUrl.startsWith("data:image/png")) {
          reject(new Error("Canvas failed to produce PNG image"));
          return;
        }
        const parts = dataUrl.split(",");
        const bin = atob(parts[1]);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: "image/png" }));
      } catch (err) {
        reject(err);
      }
    };

    if (typeof canvas.toBlob === "function") {
      canvas.toBlob((blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
        } else {
          fallbackToDataUrl();
        }
      }, "image/png");
    } else {
      fallbackToDataUrl();
    }
  });
}

/**
 * Computes exact pixel dimensions and aspect ratio for a strip layout.
 */
export function getStripDimensions(photoCount, cols = 1) {
  const safeCount = Math.max(1, photoCount || 4);
  const safeCols = Math.max(1, cols || 1);
  const isWide = safeCols >= 2;
  const SCALE = isWide ? 3 : 4;
  const BASE_W = isWide ? 320 : 185;
  const STRIP_PX = BASE_W * SCALE;
  const PAD = 7 * SCALE;
  const GAP = 4 * SCALE;
  const FOOTER_H = 26 * SCALE;

  const rows = Math.ceil(safeCount / safeCols);
  const slotW = (STRIP_PX - PAD * 2 - GAP * (safeCols - 1)) / safeCols;
  const slotH = slotW * (2 / 3);

  const canvasW = Math.round(STRIP_PX);
  const canvasH = Math.round(PAD + rows * slotH + (rows - 1) * GAP + FOOTER_H * 2 + PAD);

  return {
    isWide,
    SCALE,
    PAD,
    GAP,
    FOOTER_H,
    rows,
    slotW,
    slotH,
    canvasW,
    canvasH,
    aspectRatio: canvasW / canvasH,
  };
}

/**
 * Composites photos, background, filter, stickers, and translated footer into a PNG Blob.
 */
export async function compositeStrip({
  photos,
  cols = 1,
  bgSrc = null,
  footerText = "OmoideCam",
  footerColor = "#8198ed",
  translationId = "en",
  filterId = "none",
  filterAdjustments = null,
  selectedSticker = null,
  placedStickers = null,
}) {
  if (!photos?.length) {
    throw new Error("No photos available to generate photo strip");
  }

  // Ensure web fonts (Press Start 2P, Noto Sans CJK/Tagalog) are ready before drawing text
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    } catch {
      // ignore font loading timeout
    }
  }

  const {
    isWide,
    SCALE,
    PAD,
    GAP,
    FOOTER_H,
    slotW,
    slotH,
    canvasW,
    canvasH,
  } = getStripDimensions(photos.length, cols);

  const canvas = document.createElement("canvas");
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to create 2D canvas context");
  }

  // 1. Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);

  if (bgSrc) {
    const bgImg = await loadImage(bgSrc);
    if (bgImg) {
      drawCover(ctx, bgImg, 0, 0, canvasW, canvasH);
    }
  }

  // 2. Photos — load & draw sequentially to keep mobile peak memory low on 4–8 photo strips
  let drawnCount = 0;
  for (let i = 0; i < photos.length; i++) {
    const src = photos[i];
    if (!src) continue;

    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = PAD + col * (slotW + GAP);
    const y = PAD + row * (slotH + GAP);

    const img = await loadImage(src);
    if (img) {
      drawFilteredSlot(ctx, img, x, y, slotW, slotH, filterId, filterAdjustments);
      drawnCount++;
    }
  }

  if (drawnCount === 0) {
    canvas.width = 0;
    canvas.height = 0;
    throw new Error("Could not load any photos for the strip. Please re-upload or retake your photos.");
  }

  // 3. Stickers — prefer freely positioned placedStickers; fallback to legacy selectedSticker
  if (Array.isArray(placedStickers) && placedStickers.length > 0) {
    const imgCache = new Map();
    for (const s of placedStickers) {
      const src = getStickerSrc(s.stickerId);
      if (!src) continue;
      let stickerImg = imgCache.get(s.stickerId);
      if (stickerImg === undefined) {
        stickerImg = await loadImage(src);
        imgCache.set(s.stickerId, stickerImg);
      }
      if (!stickerImg) continue;

      const sizePct = typeof s.size === "number" ? s.size : isWide ? 22 : 30;
      const drawW = (sizePct / 100) * canvasW;
      const aspect = stickerImg.naturalWidth / stickerImg.naturalHeight || 1;
      const drawH = drawW / aspect;
      const cx = (s.x / 100) * canvasW;
      const cy = (s.y / 100) * canvasH;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(((s.rotate ?? 0) * Math.PI) / 180);
      ctx.drawImage(stickerImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }
  } else if (selectedSticker && getStickerSrc(selectedSticker)) {
    const stickerImg = await loadImage(getStickerSrc(selectedSticker));
    if (stickerImg) {
      const placements = getStickerPlacements(selectedSticker);
      const stickerSize = canvasW * (isWide ? 0.24 : 0.34);

      for (const p of placements) {
        const cx = (p.left / 100) * canvasW;
        const cy = (p.top / 100) * canvasH;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((p.rotate * Math.PI) / 180);
        ctx.scale(p.scale, p.scale);
        ctx.drawImage(stickerImg, -stickerSize / 2, -stickerSize / 2, stickerSize, stickerSize);
        ctx.restore();
      }
    }
  }

  // 4. Footer text
  ctx.font = getFooterFont(translationId, SCALE);
  ctx.fillStyle = footerColor || "#8198ed";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(footerText ?? "OmoideCam", canvasW / 2, canvasH - FOOTER_H);

  const blob = await canvasToPngBlob(canvas);
  canvas.width = 0;
  canvas.height = 0;
  return blob;
}

/**
 * Triggers a reliable file download on both desktop and mobile browsers.
 * Delays URL.revokeObjectURL so iOS Safari / Android Chrome finish starting the download.
 */
export function triggerBlobDownload(blob, filename = "omoidecam_strip.png") {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
