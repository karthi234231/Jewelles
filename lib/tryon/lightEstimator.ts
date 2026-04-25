/**
 * lightEstimator.ts — Heuristic dominant-light-angle estimation.
 *
 * Samples a 64×64 patch from the upper-centre of the live (already-mirrored)
 * canvas — the region most likely to contain the face — and computes a
 * squared-luminance-weighted centroid of all pixels that exceed a brightness
 * threshold.  The angle from the patch centre to that centroid approximates the
 * direction of the dominant light source.
 *
 * ─── Why weighted centroid (not single brightest pixel)? ────────────────────
 * A single pixel is noisy (specular glint, pixel noise).  The weighted centroid
 * aggregates all bright pixels, making the estimate stable frame-to-frame.
 * Squaring the excess-luminance weight makes it heavily selective for the true
 * highlight rather than mildly bright skin tones.
 *
 * ─── Output convention (degrees) ────────────────────────────────────────────
 *   0   = light from canvas-right
 *  −90  = light from above  (canvas Y increases downward)
 *  315  = light from upper-right  (≡ −45°) — typical portrait studio left-overhead
 *  135  = light from lower-left
 *
 * ─── Caller responsibilities ────────────────────────────────────────────────
 *   • Call at most every ~30 frames (triggers a GPU→CPU readback via getImageData).
 *   • Smooth the returned angle over time with EMA or a One-Euro filter to
 *     prevent the rendered specular from flickering between frames.
 */

const SAMPLE_SIZE      = 64;     // square patch dimensions (px)
const FACE_TOP_RATIO   = 0.08;   // patch starts at this fraction from canvas top
const BRIGHT_THRESHOLD = 185;    // 0–255 luminance cutoff; excludes mid-tone skin
const MIN_WEIGHT_SUM   = 80;     // minimum total weight before falling back
const FALLBACK_ANGLE   = 315;    // upper-right — default when no highlight found
const CENTRE_DEAD_ZONE = 1.5;    // px — near-centre result treated as no-signal

/**
 * Estimate the dominant light angle from the current canvas contents.
 *
 * @param canvas  The live try-on canvas (already has video frame drawn).
 * @returns       Angle in degrees, range −180..+180.
 */
export function estimateLightAngle(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d');
  if (!ctx) return FALLBACK_ANGLE;

  const cw = canvas.width;
  const ch = canvas.height;
  if (cw < SAMPLE_SIZE || ch < SAMPLE_SIZE) return FALLBACK_ANGLE;

  // ── Sample upper-centre patch (face region) ──────────────────────────────
  const sx = Math.floor((cw - SAMPLE_SIZE) / 2);
  const sy = Math.floor(ch * FACE_TOP_RATIO);

  let data: Uint8ClampedArray;
  try {
    data = ctx.getImageData(sx, sy, SAMPLE_SIZE, SAMPLE_SIZE).data;
  } catch {
    // Cross-origin or security error — return fallback silently.
    return FALLBACK_ANGLE;
  }

  // ── Squared-excess-luminance weighted centroid ───────────────────────────
  let sumWx = 0.0;
  let sumWy = 0.0;
  let sumW  = 0.0;

  // SAMPLE_SIZE = 64 = 2^6, so pixel index can be decoded with bit shifts.
  const stride = SAMPLE_SIZE << 2; // 4 channels × 64 columns = 256 bytes/row

  for (let row = 0; row < SAMPLE_SIZE; row++) {
    const rowBase = row * stride;
    for (let col = 0; col < SAMPLE_SIZE; col++) {
      const base = rowBase + (col << 2);
      // ITU-R BT.601 luminance coefficients
      const L = 0.299 * data[base] + 0.587 * data[base + 1] + 0.114 * data[base + 2];
      if (L <= BRIGHT_THRESHOLD) continue;

      // Squared excess: concentrates weight on the true specular highlight.
      const excess = L - BRIGHT_THRESHOLD;
      const w      = excess * excess;

      sumWx += col * w;
      sumWy += row * w;
      sumW  += w;
    }
  }

  // ── No significant highlight found — return default ───────────────────────
  if (sumW < MIN_WEIGHT_SUM) return FALLBACK_ANGLE;

  const centroidX = sumWx / sumW;
  const centroidY = sumWy / sumW;

  const dx = centroidX - SAMPLE_SIZE * 0.5;
  const dy = centroidY - SAMPLE_SIZE * 0.5;

  // Near-centre result means a very uniform patch — not trustworthy.
  if (Math.abs(dx) < CENTRE_DEAD_ZONE && Math.abs(dy) < CENTRE_DEAD_ZONE) {
    return FALLBACK_ANGLE;
  }

  return Math.atan2(dy, dx) * (180 / Math.PI);
}
