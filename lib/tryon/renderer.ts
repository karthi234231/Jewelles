/**
 * renderer.ts — Phase E: Physically-inspired Canvas 2D rendering
 *
 * All four draw functions now accept an optional `RenderOptions` bag that
 * carries per-frame data computed by the orchestration hook:
 *
 *   lightAngleDeg  — estimated dominant light direction (degrees, canvas frame)
 *   sparklePhase   — monotonically increasing phase counter for gem flares
 *   gemType        — activates the animated sparkle overlay
 *   metal          — selects the specular colour palette
 *
 * ─── Rendering layers (in order) ─────────────────────────────────────────────
 *
 *  1. Shadow       native canvas shadowBlur / shadowOffset API.  Drawn in the
 *                  same drawImage call as the jewelry (browser compositor
 *                  renders shadow first, image on top).
 *
 *  2. Jewelry      drawImage at computed position/scale.
 *
 *  3. Specular     Two-layer radial gradient with 'screen' blend mode:
 *                    • Primary hot-spot — concentrated lobe displaced toward
 *                      the estimated light direction (Phong-like).
 *                    • Rim highlight    — softer gradient on the opposite side.
 *                      On curved metal a secondary rim always appears due to
 *                      light wrapping around the surface.
 *                  + Ambient dark band ('multiply') between the two highlights:
 *                      polished metal reflects a dark environment behind the lens.
 *
 *  4. Gem sparkle  Four staggered radial-glow + 4-arm-cross flares, 'screen'
 *                  blended.  Chromatic tint matches gem type.
 *
 * ─── Blend-mode strategy ─────────────────────────────────────────────────────
 * 'screen'   — additive light energy.  Keeps dark areas dark, brightens
 *              highlights without clipping.
 * 'multiply' — multiplicative darkening for the mid-zone dark band.
 *
 * Both blend modes are well-defined for OffscreenCanvasRenderingContext2D
 * (Canvas 2D spec, same API surface).
 *
 * ─── Gradient containment ────────────────────────────────────────────────────
 * The representative radius `r` is capped at 40 % of the shorter jewelry
 * dimension.  All gradient stops reach full transparency at ≤ r from their
 * centre, keeping the overlay within the jewelry's rendered footprint and
 * avoiding visible spillover onto skin or background.
 */

import type {
  EarringTransform,
  NecklaceTransform,
  RingTransform,
  BangleTransform,
} from './types';

// ─── Shared context type alias ────────────────────────────────────────────────

type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// ─── Public render-options type ───────────────────────────────────────────────

export interface RenderOptions {
  /**
   * Dominant light angle in the CANVAS coordinate frame (degrees).
   *   0   = light from canvas-right
   *  −90  = light from above   (canvas Y increases downward)
   *  315  = light from upper-right  (typical studio-left overhead)
   * Default: 315.
   */
  lightAngleDeg?: number;
  /**
   * Monotonically increasing phase counter for the gem sparkle animation.
   * Caller should add ~0.055 per frame (≈ 1.65 Hz pulse at 30 fps).
   * Default: 0.
   */
  sparklePhase?: number;
  /**
   * Gem type.  When set, draws the animated sparkle overlay.
   * null / undefined = no sparkle.
   */
  gemType?: 'diamond' | 'ruby' | 'emerald' | 'sapphire' | 'pearl' | null;
  /**
   * Metal type.  Controls the specular tint palette.
   * null / undefined = gold.
   */
  metal?: 'gold' | 'silver' | 'rose-gold' | null;
}

// ─── Metal specular palettes ──────────────────────────────────────────────────

/**
 * Four colour stops per metal:
 *   [0] primary hot-spot centre
 *   [1] primary hot-spot outer (at ~0.28 r)
 *   [2] rim / edge highlight centre
 *   [3] ambient dark band ('multiply' gradient stop)
 *
 * Values derived from measured BRDF data (Google Filament spec):
 *   gold F0   = (1.00, 0.86, 0.57) → specular tint is warm amber
 *   silver F0 = (0.97, 0.96, 0.91) → nearly achromatic white
 *   rose-gold = blend toward copper F0 (0.95, 0.64, 0.54)
 */
const METAL_SPEC: Record<string, readonly [string, string, string, string]> = {
  gold:        ['rgba(255,250,215,0.82)', 'rgba(255,236,155,0.22)', 'rgba(255,228,138,0.40)', 'rgba(58,32,0,0.22)'],
  silver:      ['rgba(255,255,255,0.84)', 'rgba(238,238,252,0.24)', 'rgba(255,255,255,0.42)', 'rgba(18,18,28,0.20)'],
  'rose-gold': ['rgba(255,224,208,0.80)', 'rgba(255,192,172,0.22)', 'rgba(255,202,182,0.38)', 'rgba(58,18,8,0.20)'],
};
const SPEC_FALLBACK = METAL_SPEC.gold;

// ─── Gem sparkle palettes ─────────────────────────────────────────────────────

/**
 * [innerRgbaPrefix, outerRgbaPrefix] — append '1)' or '0)'.
 * Inner: saturated gem hue at the glow core.
 * Outer: slightly desaturated for natural radial fall-off.
 */
const GEM_COLORS: Readonly<Record<string, readonly [string, string]>> = {
  diamond:  ['rgba(255,255,255,', 'rgba(215,240,255,'],
  ruby:     ['rgba(255, 50, 50,', 'rgba(255,100, 65,'],
  emerald:  ['rgba( 48,255,108,', 'rgba( 65,218,118,'],
  sapphire: ['rgba( 65,122,255,', 'rgba( 95,152,255,'],
  pearl:    ['rgba(255,238,255,', 'rgba(255,215,238,'],
};

/**
 * Sparkle anchor positions (relative to bounding-box top-left).
 * Four anchors fire at staggered phase offsets so they never all peak
 * simultaneously — producing continuous, organic sparkle.
 *
 * rx/ry    fraction of imgW/imgH
 * phase    initial phase offset (radians)
 * sizeMul  size relative to baseSize
 */
const SPARKLE_ANCHORS = [
  { rx: 0.30, ry: 0.28, phase: 0.00, sizeMul: 1.00 },
  { rx: 0.68, ry: 0.60, phase: 1.80, sizeMul: 0.72 },
  { rx: 0.50, ry: 0.42, phase: 3.50, sizeMul: 0.88 },
  { rx: 0.18, ry: 0.65, phase: 2.30, sizeMul: 0.62 },
] as const;

// ─── Private helpers ──────────────────────────────────────────────────────────

/**
 * Zero out all shadow parameters so the subsequent specular / sparkle passes
 * don't inherit the shadow settings from the jewelry draw call.
 */
function clearShadow(ctx: AnyCtx): void {
  ctx.shadowColor   = 'transparent';
  ctx.shadowBlur    = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}

/**
 * drawSpecularHighlight
 *
 * Overlays a two-layer physically-inspired specular highlight in the CURRENT
 * (already translated + rotated) coordinate frame.
 *
 * @param imgX      Left edge of the jewelry bounding rect in LOCAL coords.
 * @param imgY      Top edge of the jewelry bounding rect in LOCAL coords.
 * @param imgW      Width  of the jewelry bounding rect.
 * @param imgH      Height of the jewelry bounding rect.
 * @param localAngle  Light angle in degrees, ALREADY adjusted for context rotation.
 * @param metal     Metal type string (key into METAL_SPEC).
 */
function drawSpecularHighlight(
  ctx: AnyCtx,
  imgX: number,
  imgY: number,
  imgW: number,
  imgH: number,
  localAngle: number,
  metal: string | null | undefined,
): void {
  const spec = METAL_SPEC[metal ?? ''] ?? SPEC_FALLBACK;

  // Representative radius: 40 % of shorter dimension.
  // Gradient extents are ≤ r from their respective centres, ensuring the overlay
  // stays within the jewelry's footprint.
  const r   = Math.min(imgW, imgH) * 0.40;
  const cx  = imgX + imgW * 0.5;
  const cy  = imgY + imgH * 0.5;
  const rad = localAngle * (Math.PI / 180);

  // Primary hot-spot: displaced 32 % of r toward the light.
  const hx = cx + Math.cos(rad) * r * 0.32;
  const hy = cy + Math.sin(rad) * r * 0.32;

  // Rim highlight: displaced 62 % of r AWAY from the light (opposite side).
  const ex = cx - Math.cos(rad) * r * 0.62;
  const ey = cy - Math.sin(rad) * r * 0.62;

  ctx.save();

  // ── Layer 1: primary specular hot-spot (screen) ───────────────────────────
  ctx.globalCompositeOperation = 'screen';
  const g1 = ctx.createRadialGradient(hx, hy, 0, hx, hy, r * 0.50);
  g1.addColorStop(0.00, spec[0]);
  g1.addColorStop(0.28, spec[1]);
  g1.addColorStop(1.00, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(imgX, imgY, imgW, imgH);

  // ── Layer 2: rim / edge highlight (screen) ────────────────────────────────
  // Radius is intentionally tight (22 % of r) to remain a crisp accent.
  const g2 = ctx.createRadialGradient(ex, ey, 0, ex, ey, r * 0.22);
  g2.addColorStop(0.00, spec[2]);
  g2.addColorStop(1.00, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(imgX, imgY, imgW, imgH);

  // ── Layer 3: ambient dark band (multiply) ─────────────────────────────────
  // A mid-zone annular gradient that darkens the unlit region between the two
  // highlights.  Polished metals always show this dark band.
  ctx.globalCompositeOperation = 'multiply';
  const g3 = ctx.createRadialGradient(cx, cy, r * 0.28, cx, cy, r * 0.82);
  g3.addColorStop(0.00, 'rgba(0,0,0,0)');
  g3.addColorStop(0.50, spec[3]);
  g3.addColorStop(1.00, 'rgba(0,0,0,0)');
  ctx.fillStyle = g3;
  ctx.fillRect(imgX, imgY, imgW, imgH);

  ctx.restore();
}

/**
 * drawGemSparkle
 *
 * Renders animated light flares at four fixed relative positions within the
 * jewelry bounding rect.  Each flare consists of:
 *   • A radial glow core (chromatic, gem-specific colour)
 *   • A 4-arm cross / star (longer main axes, shorter diagonal axes)
 *
 * All flares use 'screen' blend for additive light energy.
 * They fire at staggered phase offsets so they never all peak simultaneously.
 *
 * @param phase     Current animation phase (increments each frame).
 * @param gemType   Key into GEM_COLORS for chromatic tint.
 */
function drawGemSparkle(
  ctx: AnyCtx,
  imgX: number,
  imgY: number,
  imgW: number,
  imgH: number,
  phase: number,
  gemType: string,
): void {
  const colors = GEM_COLORS[gemType] ?? GEM_COLORS.diamond;
  const [innerC, outerC] = colors;

  // Base arm length: 13 % of the shorter dimension.
  const baseSize = Math.min(imgW, imgH) * 0.13;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (const sp of SPARKLE_ANCHORS) {
    // Each anchor uses sin() for a smooth, periodic pulse.
    const opacity = Math.max(0, Math.sin(phase + sp.phase));
    if (opacity < 0.04) continue; // invisible — skip draw call

    const sx = imgX + sp.rx * imgW;
    const sy = imgY + sp.ry * imgH;
    const sz = sp.sizeMul * baseSize;

    ctx.globalAlpha = opacity * 0.88;

    // ── Glow core (soft radial gradient) ─────────────────────────────────
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, sz * 0.62);
    glow.addColorStop(0, innerC + '1)');
    glow.addColorStop(1, outerC + '0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, sz * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // ── 4-arm cross (main axes : diag axes = 1.00 : 0.56) ────────────────
    ctx.strokeStyle = innerC + '0.94)';
    ctx.lineWidth   = Math.max(0.6, sz * 0.068);
    ctx.lineCap     = 'round';

    for (let arm = 0; arm < 4; arm++) {
      const angle = (arm / 4) * Math.PI; // 0°, 45°, 90°, 135°
      const len   = arm % 2 === 0 ? sz : sz * 0.56; // axis arms are longer
      ctx.beginPath();
      ctx.moveTo(sx - Math.cos(angle) * len, sy - Math.sin(angle) * len);
      ctx.lineTo(sx + Math.cos(angle) * len, sy + Math.sin(angle) * len);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  ctx.restore();
}

// ─── Earring ──────────────────────────────────────────────────────────────────

export function drawEarring(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: EarringTransform,
  opts: RenderOptions = {},
): void {
  drawSingleEarring(ctx, img, transform.left, opts);
  drawSingleEarring(ctx, img, transform.right, opts);
}

function drawSingleEarring(
  ctx: AnyCtx,
  img: ImageBitmap,
  anchor: EarringTransform['left'],
  opts: RenderOptions,
): void {
  if (!anchor.visible || anchor.scale <= 0) return;

  const { x, y, scale, rotation, alpha } = anchor;
  const {
    lightAngleDeg = 315,
    sparklePhase  = 0,
    gemType       = null,
    metal         = null,
  } = opts;

  const aspect = img.width / img.height;
  const drawH  = scale;
  const drawW  = drawH * aspect;

  // Local bounding rect (earring hangs DOWN from the lobe anchor).
  const imgX = -drawW / 2;
  const imgY = 0;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha ?? 1));
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // ── 1. Shadow + jewelry ───────────────────────────────────────────────────
  // Single drawImage with shadow params: browser renders shadow first, then image.
  ctx.shadowColor   = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur    = Math.round(drawW * 0.22);
  ctx.shadowOffsetX = Math.round(drawW * 0.04);
  ctx.shadowOffsetY = Math.round(drawH * 0.09);
  ctx.drawImage(img, imgX, imgY, drawW, drawH);
  clearShadow(ctx);

  // ── 2. Specular highlight ─────────────────────────────────────────────────
  // Subtract the context's current rotation so light stays in canvas (screen) space.
  const localAngle = lightAngleDeg - rotation * (180 / Math.PI);
  drawSpecularHighlight(ctx, imgX, imgY, drawW, drawH, localAngle, metal);

  // ── 3. Gem sparkle ────────────────────────────────────────────────────────
  if (gemType) {
    drawGemSparkle(ctx, imgX, imgY, drawW, drawH, sparklePhase, gemType);
  }

  ctx.restore();
}

// ─── Ring ─────────────────────────────────────────────────────────────────────

export function drawRing(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: RingTransform,
  opts: RenderOptions = {},
): void {
  if (!transform.visible) return;

  const { x, y, width, rotation, foreshortening = 1.0 } = transform;
  const {
    lightAngleDeg = 315,
    sparklePhase  = 0,
    gemType       = null,
    metal         = null,
  } = opts;

  const aspect     = img.width / img.height;
  const drawH      = width / aspect;
  // Foreshortening compresses the width axis to simulate the 3-D perspective
  // of a finger pointing toward / away from the lens.
  const effectiveW = width * Math.max(0.20, foreshortening);

  // Local bounding rect (ring is centred on its anchor).
  const imgX = -effectiveW / 2;
  const imgY = -drawH / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // ── 1. Shadow + jewelry ───────────────────────────────────────────────────
  ctx.shadowColor   = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur    = Math.round(drawH * 0.32);
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = Math.round(drawH * 0.18);
  ctx.drawImage(img, imgX, imgY, effectiveW, drawH);
  clearShadow(ctx);

  // ── 2. Specular highlight ─────────────────────────────────────────────────
  const localAngle = lightAngleDeg - rotation * (180 / Math.PI);
  drawSpecularHighlight(ctx, imgX, imgY, effectiveW, drawH, localAngle, metal);

  // ── 3. Gem sparkle ────────────────────────────────────────────────────────
  if (gemType) {
    drawGemSparkle(ctx, imgX, imgY, effectiveW, drawH, sparklePhase, gemType);
  }

  ctx.restore();
}

// ─── Necklace ─────────────────────────────────────────────────────────────────

export function drawNecklace(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: NecklaceTransform,
  opts: RenderOptions = {},
): void {
  if (!transform.visible || transform.points.length < 2) return;

  const { points } = transform;
  const { lightAngleDeg = 315, metal = null } = opts;

  // ── Bounding box of the 7 drape points ───────────────────────────────────
  let minX = Infinity,  maxX = -Infinity;
  let minY = Infinity,  maxY = -Infinity;

  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanW = maxX - minX;
  const spanH = maxY - minY;
  const cx    = (minX + maxX) * 0.5;
  const cy    = (minY + maxY) * 0.5;
  if (spanW < 1) return;

  // ── Fit image into drape bounding box ────────────────────────────────────
  // drawW = full shoulder-to-shoulder span.
  // drawH = aspect-correct height with a 5 % pad so the image fills the curve.
  const aspect = img.width / img.height;
  const drawW  = spanW;
  const drawH  = Math.max(spanH, drawW / aspect) * 1.05;

  // Tilt angle from leftmost to rightmost drape point.
  const first = points[0];
  const last  = points[points.length - 1];
  const tilt  = Math.atan2(last.y - first.y, last.x - first.x);

  // Local bounding rect (necklace centred on bounding-box centre).
  const imgX = -drawW * 0.5;
  const imgY = -drawH * 0.5;

  ctx.save();
  ctx.imageSmoothingEnabled  = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // ── 1. Jewelry (no shadow — necklace rests on skin; contact area too wide) ─
  ctx.drawImage(img, imgX, imgY, drawW, drawH);

  // ── 2. Specular highlight (chain/pendant always catches directional light) ─
  const localAngle = lightAngleDeg - tilt * (180 / Math.PI);
  drawSpecularHighlight(ctx, imgX, imgY, drawW, drawH, localAngle, metal);

  ctx.restore();
}

// ─── Bangle ───────────────────────────────────────────────────────────────────

export function drawBangle(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: BangleTransform,
  opts: RenderOptions = {},
): void {
  if (!transform.visible) return;

  const { x, y, width, rotation } = transform;
  const { lightAngleDeg = 315, metal = null } = opts;

  const aspect = img.width / img.height;
  const drawW  = width;
  const drawH  = drawW / aspect;

  // Local bounding rect (bangle centred on wrist anchor).
  const imgX = -drawW * 0.5;
  const imgY = -drawH * 0.5;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';
  ctx.translate(x, y);
  ctx.rotate(rotation);

  // ── 1. Shadow + jewelry ───────────────────────────────────────────────────
  ctx.shadowColor   = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur    = Math.round(drawH * 0.24);
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = Math.round(drawH * 0.12);
  ctx.drawImage(img, imgX, imgY, drawW, drawH);
  clearShadow(ctx);

  // ── 2. Specular highlight ─────────────────────────────────────────────────
  const localAngle = lightAngleDeg - rotation * (180 / Math.PI);
  drawSpecularHighlight(ctx, imgX, imgY, drawW, drawH, localAngle, metal);

  ctx.restore();
}
