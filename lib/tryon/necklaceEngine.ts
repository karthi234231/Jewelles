/**
 * necklaceEngine.ts
 *
 * Computes NecklaceTransform from a MediaPipe FaceMesh 478-landmark array.
 *
 * Key landmarks used:
 *   152  Chin centre      (lowest chin point)
 *   234  Left jaw/ear     (used as left ear reference)
 *   454  Right jaw/ear    (used as right ear reference)
 *   10   Forehead top     (used to compute face height)
 *
 * Shoulder positions are approximated by extrapolating below the ear landmarks
 * by face_height * 0.3, which gives a plausible collar-line position without
 * requiring a full body-pose model.
 *
 * The 7-point drape path (left-to-right) is computed as a catenary-like curve
 * by lifting the midpoints of adjacent control points upward by a small amount
 * so the chain hangs naturally.
 *
 * NOTE: type-only import — no MediaPipe runtime is bundled by this file.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { NecklaceTransform } from './types';

// ─── Tuning constants ─────────────────────────────────────────────────────────

/** How many face-heights below the ear the shoulder approximation sits. */
const SHOULDER_DROP_FACTOR = 0.30;

/**
 * Necklace path sag: intermediate points are pushed downward by this fraction
 * of the shoulder-to-chin vertical span to simulate gravitational drape.
 */
const SAG_FACTOR = 0.12;

/**
 * Minimum normalised face width before we suppress rendering.
 * Below this the user has turned away too far for a reliable necklace position.
 */
const MIN_FACE_WIDTH_NORM = 0.15;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toPixel(
  lm: NormalizedLandmark,
  w: number,
  h: number,
): { x: number; y: number } {
  return { x: (1 - lm.x) * w, y: lm.y * h }; // mirror X — canvas is drawn flipped
}

/** Linear interpolation between two points. */
function lerp(
  a: { x: number; y: number },
  b: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Compute the necklace drape path and scale.
 *
 * @param landmarks    478-point FaceMesh landmark array (normalised 0-1)
 * @param canvasWidth  Target canvas width in pixels
 * @param canvasHeight Target canvas height in pixels
 */
export function computeNecklaceTransform(
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
): NecklaceTransform {
  // ── Safety guard ──────────────────────────────────────────────────────────
  if (!landmarks || landmarks.length < 478) {
    return hiddenTransform();
  }

  // ── Face width check ──────────────────────────────────────────────────────
  const leftEdgeX  = landmarks[234].x;
  const rightEdgeX = landmarks[454].x;
  const faceWidthNorm = Math.abs(rightEdgeX - leftEdgeX);

  if (faceWidthNorm < MIN_FACE_WIDTH_NORM) {
    return hiddenTransform();
  }

  // ── Face height (forehead top → chin, in normalised units) ────────────────
  const foreheadY  = landmarks[10].y;
  const chinY      = landmarks[152].y;
  const faceHeightNorm = Math.abs(chinY - foreheadY);
  const faceHeightPx   = faceHeightNorm * canvasHeight;

  // ── Key pixel landmarks ───────────────────────────────────────────────────
  const chin       = toPixel(landmarks[152], canvasWidth, canvasHeight);
  const leftEar    = toPixel(landmarks[234], canvasWidth, canvasHeight);
  const rightEar   = toPixel(landmarks[454], canvasWidth, canvasHeight);

  // ── Approximate shoulder positions ────────────────────────────────────────
  const shoulderDrop = faceHeightPx * SHOULDER_DROP_FACTOR;

  const leftShoulder  = { x: leftEar.x,  y: leftEar.y  + shoulderDrop };
  const rightShoulder = { x: rightEar.x, y: rightEar.y + shoulderDrop };

  // ── Build 7-point drape path ──────────────────────────────────────────────
  //
  // Control points (before sag adjustment):
  //   P0 = leftShoulder
  //   P6 = rightShoulder
  //   P3 = chin (lowest midpoint)
  //   P1, P5 = 1/3 lerps between shoulder and chin
  //   P2, P4 = 2/3 lerps between shoulder and chin

  const p0 = leftShoulder;
  const p6 = rightShoulder;
  const p3 = chin;

  // Quarter-points along each shoulder-to-chin arc
  const p1Raw = lerp(p0, p3, 1 / 3);
  const p2Raw = lerp(p0, p3, 2 / 3);
  const p4Raw = lerp(p3, p6, 1 / 3);
  const p5Raw = lerp(p3, p6, 2 / 3);

  // Apply sag: push intermediate points down to simulate chain drape
  const sagAmount = (leftShoulder.y - chin.y) * SAG_FACTOR;

  const p1 = { x: p1Raw.x, y: p1Raw.y + sagAmount * 0.6 };
  const p2 = { x: p2Raw.x, y: p2Raw.y + sagAmount * 0.9 };
  const p4 = { x: p4Raw.x, y: p4Raw.y + sagAmount * 0.9 };
  const p5 = { x: p5Raw.x, y: p5Raw.y + sagAmount * 0.6 };

  const points = [p0, p1, p2, p3, p4, p5, p6];

  // ── Scale: necklace width relative to face width ──────────────────────────
  const necklaceSpanPx = Math.abs(rightShoulder.x - leftShoulder.x);
  const scale = necklaceSpanPx / canvasWidth; // normalised; renderer uses raw points

  return { points, scale, visible: true };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function hiddenTransform(): NecklaceTransform {
  return { points: [], scale: 1, visible: false };
}
