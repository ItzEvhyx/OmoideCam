// Real-time & export photographic adjustment engine.
// Supports: exposure, highlights, shadows, brightness, contrast,
// blackPoint, saturation, vibrance, temp (color temperature), and vignette.
// Shared between live Customize preview canvases and strip_compositor.js
// so live preview and exported PNG/QR strips match 1:1.

export const DEFAULT_ADJUSTMENTS = {
  exposure: 0,    // -100 .. 100
  highlights: 0,  // -100 .. 100
  shadows: 0,     // -100 .. 100
  brightness: 0,  // -100 .. 100
  contrast: 0,    // -100 .. 100
  blackPoint: 0,  // -100 .. 100
  saturation: 0,  // -100 .. 100
  vibrance: 0,    // -100 .. 100
  temp: 0,        // -100 (cool) .. 100 (warm)
  vignette: 0,    //    0 .. 100
};

export const ADJUSTMENT_CONTROLS = [
  { key: "exposure",   label: "Exposure",    min: -100, max: 100 },
  { key: "highlights", label: "Highlights",  min: -100, max: 100 },
  { key: "shadows",    label: "Shadows",     min: -100, max: 100 },
  { key: "brightness", label: "Brightness",  min: -100, max: 100 },
  { key: "contrast",   label: "Contrast",    min: -100, max: 100 },
  { key: "blackPoint", label: "Black Point", min: -100, max: 100 },
  { key: "saturation", label: "Saturation",  min: -100, max: 100 },
  { key: "vibrance",   label: "Vibrance",    min: -100, max: 100 },
  { key: "temp",       label: "Color Temp",  min: -100, max: 100 },
  { key: "vignette",   label: "Vignette",    min: 0,    max: 100 },
];

export function normalizeAdjustments(adj) {
  if (!adj || typeof adj !== "object") return { ...DEFAULT_ADJUSTMENTS };
  return {
    exposure:   Number(adj.exposure   ?? 0) || 0,
    highlights: Number(adj.highlights ?? 0) || 0,
    shadows:    Number(adj.shadows    ?? 0) || 0,
    brightness: Number(adj.brightness ?? 0) || 0,
    contrast:   Number(adj.contrast   ?? 0) || 0,
    blackPoint: Number(adj.blackPoint ?? 0) || 0,
    saturation: Number(adj.saturation ?? 0) || 0,
    vibrance:   Number(adj.vibrance   ?? 0) || 0,
    temp:       Number(adj.temp       ?? 0) || 0,
    vignette:   Number(adj.vignette   ?? 0) || 0,
  };
}

export function hasActiveAdjustments(adj) {
  if (!adj) return false;
  return (
    adj.exposure !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.blackPoint !== 0 ||
    adj.saturation !== 0 ||
    adj.vibrance !== 0 ||
    adj.temp !== 0 ||
    adj.vignette !== 0
  );
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * Applies all 10 photographic adjustments directly onto an already-drawn 2D canvas context.
 */
export function applyPhotoAdjustmentsToCtx(ctx, w, h, rawAdj) {
  const adj = normalizeAdjustments(rawAdj);
  if (!hasActiveAdjustments(adj)) return;

  const hasPixelOps =
    adj.exposure !== 0 ||
    adj.highlights !== 0 ||
    adj.shadows !== 0 ||
    adj.brightness !== 0 ||
    adj.contrast !== 0 ||
    adj.blackPoint !== 0 ||
    adj.saturation !== 0 ||
    adj.vibrance !== 0 ||
    adj.temp !== 0;

  if (hasPixelOps) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Precompute scalar factors outside the pixel loop for 60fps responsiveness
    const expGain = adj.exposure !== 0 ? Math.pow(2, adj.exposure / 100) : 1;
    const tempVal = adj.temp / 100; // -1..1
    const tempR = tempVal > 0 ? 1 + tempVal * 0.24 : 1 + tempVal * 0.16;
    const tempG = tempVal > 0 ? 1 + tempVal * 0.05 : 1 + tempVal * 0.02;
    const tempB = tempVal > 0 ? 1 - tempVal * 0.22 : 1 - tempVal * 0.26;

    const brightShift = adj.brightness * 0.85;
    const hiAmt = (adj.highlights / 100) * 95;
    const shAmt = (adj.shadows / 100) * 95;

    const bp = adj.blackPoint / 100; // >0 crushes blacks, <0 lifts black floor
    const bpCut = bp > 0 ? bp * 72 : 0;
    const bpScale = bp > 0 ? 255 / Math.max(1, 255 - bpCut) : 1;
    const bpLift = bp < 0 ? -bp * 48 : 0;
    const bpLiftScale = bp < 0 ? (255 - bpLift) / 255 : 1;

    const contrastFactor =
      adj.contrast >= 0
        ? 1 + (adj.contrast / 100) * 1.15
        : Math.max(0.2, 1 + (adj.contrast / 100) * 0.8);

    const satFactor = 1 + adj.saturation / 100;
    const vibAmt = adj.vibrance / 100;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];

      // 1. Exposure (EV gain)
      if (expGain !== 1) {
        r *= expGain;
        g *= expGain;
        b *= expGain;
      }

      // 2. Color Temperature (warm/cool white balance)
      if (tempVal !== 0) {
        r *= tempR;
        g *= tempG;
        b *= tempB;
      }

      // 3. Brightness
      if (brightShift !== 0) {
        r += brightShift;
        g += brightShift;
        b += brightShift;
      }

      // 4. Highlights & Shadows (smooth luminance-weighted tone shaping)
      if (hiAmt !== 0 || shAmt !== 0) {
        const cr = r < 0 ? 0 : r > 255 ? 255 : r;
        const cg = g < 0 ? 0 : g > 255 ? 255 : g;
        const cb = b < 0 ? 0 : b > 255 ? 255 : b;
        const lum = (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255;
        let toneDelta = 0;
        if (shAmt !== 0) {
          const sw = (1 - lum) * (1 - lum);
          toneDelta += shAmt * sw;
        }
        if (hiAmt !== 0) {
          const hw = lum * lum;
          toneDelta += hiAmt * hw;
        }
        r += toneDelta;
        g += toneDelta;
        b += toneDelta;
      }

      // 5. Black Point (crush blacks or lift matte floor)
      if (bp > 0) {
        r = (r - bpCut) * bpScale;
        g = (g - bpCut) * bpScale;
        b = (b - bpCut) * bpScale;
      } else if (bp < 0) {
        r = bpLift + r * bpLiftScale;
        g = bpLift + g * bpLiftScale;
        b = bpLift + b * bpLiftScale;
      }

      // 6. Contrast
      if (contrastFactor !== 1) {
        r = (r - 128) * contrastFactor + 128;
        g = (g - 128) * contrastFactor + 128;
        b = (b - 128) * contrastFactor + 128;
      }

      // 7. Saturation
      if (satFactor !== 1) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = lum + (r - lum) * satFactor;
        g = lum + (g - lum) * satFactor;
        b = lum + (b - lum) * satFactor;
      }

      // 8. Vibrance (smart chroma boost weighted toward muted colors)
      if (vibAmt !== 0) {
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        const curSat = Math.min(1, Math.max(0, (maxC - minC) / 255));
        const boost = 1 + vibAmt * (1 - curSat * 0.85);
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = lum + (r - lum) * boost;
        g = lum + (g - lum) * boost;
        b = lum + (b - lum) * boost;
      }

      d[i] = clampByte(r);
      d[i + 1] = clampByte(g);
      d[i + 2] = clampByte(b);
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // 9. Vignette (smooth radial corner darkening)
  if (adj.vignette > 0) {
    const strength = Math.min(1, adj.vignette / 100);
    const cx = w / 2;
    const cy = h / 2;
    const innerR = Math.min(w, h) * (0.48 - strength * 0.16);
    const outerR = Math.hypot(cx, cy) * 1.05;
    const grad = ctx.createRadialGradient(cx, cy, Math.max(1, innerR), cx, cy, outerR);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.55, `rgba(0,0,0,${(strength * 0.28).toFixed(3)})`);
    grad.addColorStop(1, `rgba(0,0,0,${(strength * 0.82).toFixed(3)})`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
