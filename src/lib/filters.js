// Client-side filter definitions (zero backend / Cloudinary dependency)

export const FILTER_ORDER = [
  "none",
  "al_dente",
  "athena",
  "audrey",
  "aurora",
  "daguerre",
  "eucalyptus",
  "fes",
  "frost",
  "hairspray",
  "hokusai",
  "grayscale",
  "sepia",
  "blur",
  "sharpen",
  "pixelate",
];

export const FILTERS = {
  none: {
    label: "Original",
    css: "",
    ops: {},
  },
  al_dente: {
    label: "Al Dente",
    css: "sepia(0.3) saturate(1.4) brightness(1.05) contrast(1.1)",
    ops: { sepia: 0.3, saturate: 1.4, brightness: 1.05, contrast: 1.1 },
  },
  athena: {
    label: "Athena",
    css: "brightness(1.15) saturate(0.85) contrast(0.95)",
    ops: { brightness: 1.15, saturate: 0.85, contrast: 0.95 },
  },
  audrey: {
    label: "Audrey",
    css: "grayscale(1) contrast(1.2) brightness(0.95)",
    ops: { grayscale: 1, contrast: 1.2, brightness: 0.95 },
  },
  aurora: {
    label: "Aurora",
    css: "saturate(1.6) hue-rotate(10deg) brightness(1.1)",
    ops: { saturate: 1.6, hueRotate: 10, brightness: 1.1 },
  },
  daguerre: {
    label: "Daguerre",
    css: "sepia(0.7) contrast(1.1) brightness(0.9) saturate(0.8)",
    ops: { sepia: 0.7, contrast: 1.1, brightness: 0.9, saturate: 0.8 },
  },
  eucalyptus: {
    label: "Eucalyptus",
    css: "saturate(0.7) hue-rotate(80deg) brightness(1.05)",
    ops: { saturate: 0.7, hueRotate: 80, brightness: 1.05 },
  },
  fes: {
    label: "Fes",
    css: "sepia(0.4) saturate(1.3) hue-rotate(-10deg) brightness(1.05)",
    ops: { sepia: 0.4, saturate: 1.3, hueRotate: -10, brightness: 1.05 },
  },
  frost: {
    label: "Frost",
    css: "saturate(0.8) hue-rotate(180deg) brightness(1.1) contrast(0.95)",
    ops: { saturate: 0.8, hueRotate: 180, brightness: 1.1, contrast: 0.95 },
  },
  hairspray: {
    label: "Hairspray",
    css: "saturate(1.8) contrast(1.2) brightness(1.05)",
    ops: { saturate: 1.8, contrast: 1.2, brightness: 1.05 },
  },
  hokusai: {
    label: "Hokusai",
    css: "saturate(0.6) contrast(1.3) hue-rotate(200deg)",
    ops: { saturate: 0.6, contrast: 1.3, hueRotate: 200 },
  },
  grayscale: {
    label: "B&W",
    css: "grayscale(1)",
    ops: { grayscale: 1 },
  },
  sepia: {
    label: "Sepia",
    css: "sepia(1)",
    ops: { sepia: 1 },
  },
  blur: {
    label: "Blur",
    css: "blur(3px)",
    ops: { blur: 3 },
  },
  sharpen: {
    label: "Sharpen",
    css: "contrast(1.4) brightness(1.05)",
    ops: { contrast: 1.4, brightness: 1.05 },
  },
  pixelate: {
    label: "Pixelate",
    css: "contrast(1.2) saturate(1.1)",
    ops: { contrast: 1.2, saturate: 1.1, pixelate: 10 },
  },
};

export function getFilterCss(filterId) {
  return FILTERS[filterId]?.css ?? "";
}

export function getFilterOps(filterId) {
  return FILTERS[filterId]?.ops ?? {};
}
