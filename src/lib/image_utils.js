// Mobile-safe image loading & downscaling utilities.
// Prevents mobile canvas memory crashes ("data:,"), blob URL invalidation,
// and storage quota errors when handling 3–8 high-resolution phone photos.

const DEFAULT_MAX_DIM = 1200;
const DEFAULT_QUALITY = 0.86;

export function isValidImageDataUrl(value) {
  return (
    typeof value === "string" &&
    value.startsWith("data:image/") &&
    value.length > 100
  );
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    // Never set crossOrigin on data: or blob: URLs — breaks on some mobile browsers
    if (!src.startsWith("data:") && !src.startsWith("blob:") && !src.startsWith("/")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new Error("Decoded image has zero dimensions"));
      }
    };
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = src;
  });
}

function drawResizedToJpeg(source, srcW, srcH, maxDim = DEFAULT_MAX_DIM, quality = DEFAULT_QUALITY) {
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to acquire 2D canvas context");
  }

  // White backdrop for transparent PNGs converted to JPEG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, targetW, targetH);

  const dataUrl = canvas.toDataURL("image/jpeg", quality);

  // Release GPU/RAM backing buffer immediately (crucial on mobile Safari/Chrome)
  canvas.width = 0;
  canvas.height = 0;

  if (!isValidImageDataUrl(dataUrl)) {
    throw new Error("Canvas export returned empty image data");
  }

  return dataUrl;
}

/**
 * Safely converts a user-selected File into a mobile-safe compressed JPEG data URL.
 */
export async function processImageFile(file, opts = {}) {
  const maxDim = opts.maxDim ?? DEFAULT_MAX_DIM;
  const quality = opts.quality ?? DEFAULT_QUALITY;

  // Prefer createImageBitmap (respects EXIF orientation natively and uses less memory)
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return drawResizedToJpeg(bitmap, bitmap.width, bitmap.height, maxDim, quality);
      } finally {
        bitmap.close?.();
      }
    } catch {
      // Fall through to FileReader + HTMLImageElement
    }
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  return drawResizedToJpeg(img, img.naturalWidth, img.naturalHeight, maxDim, quality);
}

/**
 * Safely captures a live camera video frame (with optional overlay canvas) into a bounded JPEG data URL.
 */
export function captureVideoFrame(video, overlayCanvas = null, opts = {}) {
  const maxDim = opts.maxDim ?? DEFAULT_MAX_DIM;
  const quality = opts.quality ?? 0.88;

  const rawW = video.videoWidth || 640;
  const rawH = video.videoHeight || 480;
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
  const w = Math.max(1, Math.round(rawW * scale));
  const h = Math.max(1, Math.round(rawH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  ctx.restore();

  if (overlayCanvas && overlayCanvas.width > 0 && overlayCanvas.height > 0) {
    ctx.drawImage(overlayCanvas, 0, 0, w, h);
  }

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  canvas.width = 0;
  canvas.height = 0;

  if (!isValidImageDataUrl(dataUrl)) {
    throw new Error("Camera frame capture failed");
  }

  return dataUrl;
}
