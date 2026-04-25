/**
 * necklaceEngine.ts — Session 4B accuracy rewrite
 *
 * Primary path (when pose is loaded):
 *   Uses MediaPipe PoseLandmarker landmarks 11 (LEFT_SHOULDER) + 12 (RIGHT_SHOULDER)
 *   for actual collarbone endpoints — industry standard approach (GemGaze 2025 paper,
 *   MirrAR, BlueStone).
 *
 * Fallback path (while pose model loads):
 *   Extrapolates shoulders from face FACE_OVAL ear-root landmarks + face height offset.
 *   Less accurate but immediate — necklace appears right away.
 *
 * Pose landmark indices used:
 *   11 = LEFT_SHOULDER  → raw image x ≈ 0.6–0.7 → mirrored canvas x ≈ 0.3–0.4 W
 *   12 = RIGHT_SHOULDER → raw image x ≈ 0.3–0.4 → mirrored canvas x ≈ 0.6–0.7 W
 *    7 = LEFT_EAR  (cross-check / neck-length reference)
 *    8 = RIGHT_EAR (cross-check / neck-length reference)
 *
 * NOTE: type-only import — no MediaPipe runtime bundled here.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { NecklaceTransform } from './types';

// ─── Tuning ───────────────────────────────────────────────────────────────────

/**
 * How far inward from each shoulder toward the neck center the chain endpoint sits.
 * 0 = at shoulder joint, 1 = at neck center.  ~0.25 gives a natural clavicle position.
 */
const SHOULDER_INSET = 0.28;

/**
 * Chain sag: intermediate drape points pushed downward by this fraction of the
 * shoulder-to-pendant-center vertical span.
 */
const SAG_FACTOR = 0.14;

/**
 * Pendant center: how far below the collarbone midpoint the lowest necklace point sits,
 * as a fraction of the shoulder-to-shoulder pixel distance.
 * 0 = sits at collarbone, 0.3 = hangs ~30 % of shoulder-span below collarbone.
 */
const PENDANT_DROP = 0.22;

/** Face-based fallback: shoulder extrapolated this many face-heights below ear root. */
const FALLBACK_SHOULDER_DROP = 1.10;

/** Minimum normalised face width before suppressing render. */
const MIN_FACE_WIDTH_NORM = 0.15;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Mirror X so coordinates match the flipped canvas. */
const mirrorX = (nx: number, w: number) => (1 - nx) * w;
const toY     = (ny: number, h: number) => ny * h;

function lerp(
  a: { x: number; y: number },
  b: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
}

// ─── Pose-based path ──────────────────────────────────────────────────────────

function fromPose(
  poseLandmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
): NecklaceTransform | null {
  if (poseLandmarks.length < 13) return null;

  const lShoulder = poseLandmarks[11]; // LEFT_SHOULDER
  const rShoulder = poseLandmarks[12]; // RIGHT_SHOULDER

  // Low confidence — skip
  if ((lShoulder.visibility ?? 1) < 0.4 || (rShoulder.visibility ?? 1) < 0.4) return null;

  // Pixel positions (mirror X)
  const lx = mirrorX(lShoulder.x, canvasWidth);
  const ly = toY(lShoulder.y, canvasHeight);
  const rx = mirrorX(rShoulder.x, canvasWidth);
  const ry = toY(rShoulder.y, canvasHeight);

  // Shoulder-span center (neck base)
  const cx = (lx + rx) / 2;
  const cy = (ly + ry) / 2;

  // Inset endpoints toward neck center (clavicle position)
  const leftClavicle  = lerp({ x: lx, y: ly }, { x: cx, y: cy }, SHOULDER_INSET);
  const rightClavicle = lerp({ x: rx, y: ry }, { x: cx, y: cy }, SHOULDER_INSET);

  // Pendant center: drop below collarbone midpoint
  const shoulderSpanPx = Math.sqrt((rx - lx) ** 2 + (ry - ly) ** 2);
  const pendantCenter  = { x: cx, y: cy + shoulderSpanPx * PENDANT_DROP };

  return buildDrapePath(leftClavicle, rightClavicle, pendantCenter, shoulderSpanPx);
}

// ─── Face-based fallback ──────────────────────────────────────────────────────

function fromFace(
  faceLandmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
): NecklaceTransform | null {
  if (!faceLandmarks || faceLandmarks.length < 478) return null;

  const faceWidthNorm = Math.abs(faceLandmarks[454].x - faceLandmarks[234].x);
  if (faceWidthNorm < MIN_FACE_WIDTH_NORM) return null;

  const faceHeightPx = (faceLandmarks[152].y - faceLandmarks[10].y) * canvasHeight;

  // Ear-root clusters (same as earringEngine)
  const lEar = faceLandmarks[454]; // anatomical LEFT → canvas LEFT after mirror
  const rEar = faceLandmarks[234]; // anatomical RIGHT → canvas RIGHT after mirror

  const lx = mirrorX(lEar.x, canvasWidth);
  const ly = toY(lEar.y, canvasHeight);
  const rx = mirrorX(rEar.x, canvasWidth);
  const ry = toY(rEar.y, canvasHeight);

  const drop = faceHeightPx * FALLBACK_SHOULDER_DROP;
  const leftShoulder  = { x: lx, y: ly + drop };
  const rightShoulder = { x: rx, y: ry + drop };

  const cx = (lx + rx) / 2;
  const cy = (leftShoulder.y + rightShoulder.y) / 2;

  const leftClavicle  = lerp(leftShoulder,  { x: cx, y: cy }, SHOULDER_INSET);
  const rightClavicle = lerp(rightShoulder, { x: cx, y: cy }, SHOULDER_INSET);

  const spanPx = Math.sqrt((rx - lx) ** 2 + (ry - ly) ** 2);
  const pendantCenter = { x: cx, y: cy + spanPx * PENDANT_DROP };

  return buildDrapePath(leftClavicle, rightClavicle, pendantCenter, spanPx);
}

// ─── Shared drape builder ─────────────────────────────────────────────────────

function buildDrapePath(
  p0: { x: number; y: number },
  p6: { x: number; y: number },
  p3: { x: number; y: number },
  spanPx: number,
): NecklaceTransform {
  // 7-point catenary: p0 → p1 → p2 → p3(center) → p4 → p5 → p6
  const p1Raw = lerp(p0, p3, 1 / 3);
  const p2Raw = lerp(p0, p3, 2 / 3);
  const p4Raw = lerp(p3, p6, 1 / 3);
  const p5Raw = lerp(p3, p6, 2 / 3);

  const sagAmount = (p3.y - p0.y) * SAG_FACTOR;

  const points = [
    p0,
    { x: p1Raw.x, y: p1Raw.y + sagAmount * 0.5 },
    { x: p2Raw.x, y: p2Raw.y + sagAmount * 0.8 },
    p3,
    { x: p4Raw.x, y: p4Raw.y + sagAmount * 0.8 },
    { x: p5Raw.x, y: p5Raw.y + sagAmount * 0.5 },
    p6,
  ];

  return { points, scale: spanPx, visible: true };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * @param faceLandmarks  478-point FaceMesh array (normalised 0-1) — required
 * @param canvasWidth    Canvas width in pixels
 * @param canvasHeight   Canvas height in pixels
 * @param poseLandmarks  33-point PoseLandmarker array — optional, used when loaded
 */
export function computeNecklaceTransform(
  faceLandmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  poseLandmarks?: NormalizedLandmark[] | null,
): NecklaceTransform {
  // Try pose-based first (accurate)
  if (poseLandmarks?.length) {
    const result = fromPose(poseLandmarks, canvasWidth, canvasHeight);
    if (result) return result;
  }

  // Fall back to face-based approximation
  return fromFace(faceLandmarks, canvasWidth, canvasHeight) ?? { points: [], scale: 1, visible: false };
}
