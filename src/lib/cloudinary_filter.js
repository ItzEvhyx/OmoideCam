export const FILTERS = {
  // ── Artistic filters (e_art) ──────────────────────────────────────────────
  al_dente:    { label: "Al Dente",    transform: "e_art:al_dente" },
  athena:      { label: "Athena",      transform: "e_art:athena" },
  audrey:      { label: "Audrey",      transform: "e_art:audrey" },
  aurora:      { label: "Aurora",      transform: "e_art:aurora" },
  daguerre:    { label: "Daguerre",    transform: "e_art:daguerre" },
  eucalyptus:  { label: "Eucalyptus",  transform: "e_art:eucalyptus" },
  fes:         { label: "Fes",         transform: "e_art:fes" },
  frost:       { label: "Frost",       transform: "e_art:frost" },
  hairspray:   { label: "Hairspray",   transform: "e_art:hairspray" },
  hokusai:     { label: "Hokusai",     transform: "e_art:hokusai" },

  // ── Built-in effects ──────────────────────────────────────────────────────
  grayscale:   { label: "B&W",         transform: "e_grayscale" },
  sepia:       { label: "Sepia",       transform: "e_sepia" },
  blur:        { label: "Blur",        transform: "e_blur:300" },      // 1–2000, tune to taste
  sharpen:     { label: "Sharpen",     transform: "e_sharpen:100" },   // 1–2000
  pixelate:    { label: "Pixelate",    transform: "e_pixelate:8" },    // pixel block size
  none:        { label: "Original",    transform: null },
};

/**
 * Builds a Cloudinary transformation URL for a given publicId + filter.
 * @param {string} publicId   - e.g. "omoidecam/abc123"
 * @param {string} filterId   - key from FILTERS above, e.g. "aurora"
 * @param {object} [opts]     - optional: { width, quality }
 * @returns {string}          - full Cloudinary delivery URL
 */
export function getFilteredUrl(publicId, filterId, opts = {}) {
  const cloudName  = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const filter     = FILTERS[filterId];
  const transform  = filter?.transform ?? null;

  const parts = ["f_auto", "q_auto"];                   // always auto format + quality
  if (opts.width)   parts.push(`w_${opts.width}`);
  if (transform)    parts.push(transform);

  const transformStr = parts.join(",");

  return `https://res.cloudinary.com/${cloudName}/image/upload/${transformStr}/${publicId}`;
}