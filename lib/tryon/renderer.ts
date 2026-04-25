/**
 * renderer.ts
 *
 * Canvas 2-D renderer that composites jewelry overlay images onto a canvas
 * that may be either a regular CanvasRenderingContext2D or an
 * OffscreenCanvasRenderingContext2D (for use in a Worker).
 *
 * All three draw functions:
 *   • save / restore canvas state around every operation
 *   • set imageSmoothingQuality to 'high'
 *   • apply translate → rotate → scale before drawing
 *   • draw the image centred on the anchor point (x, y)
 *
 * This file has no React or MediaPipe imports and is safe for both
 * browser and Worker execution contexts.
 */

import type { EarringTransform, NecklaceTransform, RingTransform, BangleTransform } from './types';

// ─── Shared type alias ────────────────────────────────────────────────────────

type AnyCtx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// ─── Earring ──────────────────────────────────────────────────────────────────

/**
 * Draw left and right earring images.
 *
 * The earring image is assumed to be a square-ish transparent PNG.
 * It is drawn centred on the anchor point and scaled so its height
 * matches `anchor.scale` pixels.
 */
export function drawEarring(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: EarringTransform,
): void {
  drawSingleEarring(ctx, img, transform.left);
  drawSingleEarring(ctx, img, transform.right);
}

function drawSingleEarring(
  ctx: AnyCtx,
  img: ImageBitmap,
  anchor: EarringTransform['left'],
): void {
  if (!anchor.visible || anchor.scale <= 0) return;

  const { x, y, scale, rotation, alpha } = anchor;

  const aspect = img.width / img.height;
  const drawH  = scale;
  const drawW  = drawH * aspect;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha ?? 1));

  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Soft drop shadow — rendered automatically by the browser's compositing
  // engine on top of the transparent PNG (respects alpha cutout).
  ctx.shadowColor    = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur     = Math.round(drawW * 0.18);
  ctx.shadowOffsetX  = Math.round(drawW * 0.04);
  ctx.shadowOffsetY  = Math.round(drawH * 0.07);

  // Earring hangs downward from the lobe anchor — centred horizontally
  ctx.drawImage(img, -drawW / 2, 0, drawW, drawH);

  ctx.restore();
}

// ─── Ring ─────────────────────────────────────────────────────────────────────

/**
 * Draw a ring image centred on the ring-finger placement point.
 *
 * The ring image is stretched to `transform.width` pixels wide while
 * maintaining its aspect ratio, then rotated to follow the finger.
 */
export function drawRing(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: RingTransform,
): void {
  if (!transform.visible) return;

  const { x, y, width, rotation, foreshortening = 1.0 } = transform;

  const aspect = img.width / img.height;
  const drawH  = width / aspect;

  // Foreshortening: compress the width axis (along the finger direction) to
  // simulate the 3-D perspective effect.
  //   foreshortening ≈ 1 → finger is horizontal → ring looks like an oval band
  //   foreshortening → 0 → finger points at lens → ring looks nearly circular
  const effectiveW = width * Math.max(0.20, foreshortening);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';

  ctx.translate(x, y);
  ctx.rotate(rotation);

  // Drop shadow below the ring (offset along the "down" axis in finger space)
  ctx.shadowColor   = 'rgba(0, 0, 0, 0.30)';
  ctx.shadowBlur    = Math.round(drawH * 0.28);
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = Math.round(drawH * 0.14);

  // Draw centred on anchor with foreshortened width
  ctx.drawImage(img, -effectiveW / 2, -drawH / 2, effectiveW, drawH);

  ctx.restore();
}

// ─── Necklace ─────────────────────────────────────────────────────────────────

/**
 * Draw a necklace image that follows the 7-point drape curve.
 *
 * Strategy:
 *   1. Compute the bounding box of all drape points.
 *   2. Stretch the necklace image to fill that bounding box on-canvas.
 *   3. Use the overall tilt of the P0→P6 vector to rotate the image so
 *      it follows a tilted head/neck.
 *
 * For a production implementation you may prefer a shader-based mesh warp;
 * this approach gives a good-enough result with pure Canvas 2-D.
 */
export function drawNecklace(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: NecklaceTransform,
): void {
  if (!transform.visible || transform.points.length < 2) return;

  const { points } = transform;

  // ── Bounding box of the drape points ─────────────────────────────────────
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;

  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const spanW  = maxX - minX;
  const spanH  = maxY - minY;
  const cx     = (minX + maxX) / 2;
  const cy     = (minY + maxY) / 2;

  // Guard against degenerate transforms
  if (spanW < 1) return;

  // ── Fit image dimensions into the drape bounding box ─────────────────────
  // We keep the image's aspect ratio and use spanW as the reference width.
  const aspect = img.width / img.height;
  const drawW  = spanW;
  // Blend between aspect-correct height and actual bounding-box height (60/40)
  // so the image hugs the curve without severe distortion.
  const drawH  = Math.max(spanH, drawW / aspect) * 1.05;

  // ── Tilt angle from leftmost to rightmost drape point ────────────────────
  const first = points[0];
  const last  = points[points.length - 1];
  const tilt  = Math.atan2(last.y - first.y, last.x - first.x);

  ctx.save();
  ctx.imageSmoothingEnabled  = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';

  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // Draw centred on the bounding-box centre
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

  ctx.restore();
}

// ─── Bangle ───────────────────────────────────────────────────────────────────

/**
 * Draw a bangle image centred on the wrist placement point.
 *
 * The bangle image is stretched to `transform.width` pixels wide while
 * maintaining its aspect ratio, then rotated to follow the wrist axis.
 */
export function drawBangle(
  ctx: AnyCtx,
  img: ImageBitmap,
  transform: BangleTransform,
): void {
  if (!transform.visible) return;
  const { x, y, width, rotation } = transform;
  const aspect = img.width / img.height;
  const drawW = width;
  const drawH = drawW / aspect;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  (ctx as CanvasRenderingContext2D).imageSmoothingQuality = 'high';
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}
