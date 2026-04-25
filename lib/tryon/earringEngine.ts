/**
 * earringEngine.ts — Session 5 accuracy + robustness rewrite
 *
 * Bug fixes vs Session 4:
 *  1. Visibility check was tautological (always true) — replaced with
 *     face-center-distance check using nose tip (landmark 1) as reference.
 *  2. Added minimum inter-ear distance guard (face too close → suppress).
 *  3. Better lobe Y offset: anchored to jaw–tragus reference, not face height %.
 *  4. Foreshortening: yaw-based X-scale passed through transform so the earring
 *     appears to "turn" with the head instead of staying flat.
 *  5. Left ear now uses landmark 356 (left tragion) alongside 454 for better
 *     tragus positioning instead of 361 (which is lower jaw area).
 *
 * Landmark anatomy (MediaPipe 478-point FaceMesh):
 *   Right tragion (ear canal): landmark 127   — MOST RELIABLE
 *   Right ear helix (upper):   landmark 234
 *   Right cheek/jaw:           landmark 93    — lower, used for Y depth reference
 *
 *   Left tragion:              landmark 356   — MOST RELIABLE
 *   Left ear helix (upper):    landmark 454
 *   Left cheek/jaw:            landmark 323   — lower, used for Y depth reference
 *
 * Coordinate convention:
 *   MediaPipe landmarks: normalised [0,1] in RAW video frame space
 *   canvas: mirrored — mirrorX = (1 − rawX) × canvasWidth
 *   Y is NOT mirrored — ny × canvasHeight is correct for both.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { EarringTransform }   from './types';

// ─── Tuning ───────────────────────────────────────────────────────────────────

const MIN_FACE_WIDTH_NORM = 0.10;

/**
 * Minimum inter-ear pixel distance (fraction of canvas width).
 * Below this the ears are likely outside the frame → suppress render.
 */
const MIN_INTER_EAR_FRAC = 0.10;

/**
 * Each ear must be at least this fraction of face-width laterally away
 * from the nose tip (in raw video coords).  Prevents "earring at nose"
 * when landmark detection degrades (face too close, extreme pose, etc.).
 */
const MIN_EAR_SIDE_OFFSET_FRAC = 0.28;

/**
 * Lobe Y offset as a fraction of the TRAGION-TO-JAW vertical distance.
 * Earlobe sits ~25 % of the way from the tragus down to the jaw.
 * This is more stable than a fixed % of face height.
 */
const LOBE_Y_OFFSET_TRAGION_JAW_FRAC = 0.25;

/**
 * Earring rendered height as a fraction of the inter-ear pixel distance.
 * ~0.40 produces a natural size for standard drop earrings.
 */
const INTER_EAR_SCALE = 0.40;

/** Yaw fade thresholds (degrees). */
const YAW_FADE_START_DEG = 15;
const YAW_FADE_END_DEG   = 70;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function centroid(lm: NormalizedLandmark[], indices: number[]) {
  let sx = 0, sy = 0;
  for (const i of indices) { sx += lm[i].x; sy += lm[i].y; }
  const n = indices.length;
  return { x: sx / n, y: sy / n };
}

function dist2D(ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

function extractYaw(matrix: Float32Array | null | undefined): number {
  if (!matrix || matrix.length < 16) return 0;
  // Column-major 4×4: R[0][2] = matrix[8], R[2][2] = matrix[10]
  return Math.atan2(matrix[8], matrix[10]);
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function computeEarringTransform(
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  transformMatrix?: Float32Array | null,
): EarringTransform {
  if (!landmarks || landmarks.length < 478) return hiddenTransform();

  // ── Face width guard ──────────────────────────────────────────────────────
  // landmarks[234] = right cheek edge, landmarks[454] = left cheek edge
  const faceWidthNorm = Math.abs(landmarks[454].x - landmarks[234].x);
  if (faceWidthNorm < MIN_FACE_WIDTH_NORM) return hiddenTransform();

  // ── Ear-root clusters (tragion = most reliable single landmark) ───────────
  // Right ear: use tragion 127 as primary, upper helix 234 for stability.
  const rightRoot = centroid(landmarks, [127, 234]);
  // Left ear:  use tragion 356 as primary, upper helix 454 for stability.
  const leftRoot  = centroid(landmarks, [356, 454]);

  // ── Nose tip as face-center X reference (raw video space) ────────────────
  const noseX = landmarks[1].x; // nose tip, raw video X ≈ 0.5 for frontal face

  // ── Visibility: each ear must be clearly to its side of the nose ──────────
  // In raw video: anatomical right ear has LOW X (left side of frame).
  //               anatomical left  ear has HIGH X (right side of frame).
  // Required minimum offset from nose = 28% of face width.
  const minOffset = faceWidthNorm * MIN_EAR_SIDE_OFFSET_FRAC;

  // rightRoot.x must be significantly LESS than noseX (further left in raw frame)
  const rightEarDetected = (noseX - rightRoot.x) > minOffset;
  // leftRoot.x must be significantly MORE than noseX (further right in raw frame)
  const leftEarDetected  = (leftRoot.x - noseX)  > minOffset;

  // If neither ear is properly detected, bail out.
  if (!rightEarDetected && !leftEarDetected) return hiddenTransform();

  // ── Canvas pixel conversions (mirror X, direct Y) ─────────────────────────
  const mirrorX = (nx: number) => (1 - nx) * canvasWidth;
  const toY     = (ny: number) => ny * canvasHeight;

  // ── Lobe Y offset using jaw (landmark 152) as bottom reference ────────────
  // Jaw Y in raw video coords; tragion Y is at upper ear.
  // Lobe = tragion + 25% of (jaw − tragion) vertical distance.
  const jawY       = toY(landmarks[152].y);
  const rightTragY = toY(landmarks[127].y);
  const leftTragY  = toY(landmarks[356].y);

  const rightLobeY = rightTragY + (jawY - rightTragY) * LOBE_Y_OFFSET_TRAGION_JAW_FRAC;
  const leftLobeY  = leftTragY  + (jawY - leftTragY)  * LOBE_Y_OFFSET_TRAGION_JAW_FRAC;

  const rightX = mirrorX(rightRoot.x);
  const leftX  = mirrorX(leftRoot.x);

  // ── Inter-ear distance guard ──────────────────────────────────────────────
  const interEarPx = dist2D(leftX, leftLobeY, rightX, rightLobeY);
  if (interEarPx < canvasWidth * MIN_INTER_EAR_FRAC) return hiddenTransform();

  // ── Earring height from inter-ear distance ────────────────────────────────
  const earringH = interEarPx * INTER_EAR_SCALE;

  // ── Head tilt (roll) from eye outer corners ───────────────────────────────
  // In mirrored canvas: eyeR (anatomical right = low raw X) maps to HIGH canvas X.
  // So the roll direction matches what the user sees in the mirror.
  const eyeR = landmarks[33];   // right outer corner (raw low X → canvas high X)
  const eyeL = landmarks[263];  // left  outer corner (raw high X → canvas low X)
  const tilt = Math.atan2(
    (eyeR.y - eyeL.y) * canvasHeight,
    (eyeL.x - eyeR.x) * canvasWidth, // eyeL.x > eyeR.x in raw → negate gives mirror-correct sign
  );

  // ── Yaw extraction + alpha ────────────────────────────────────────────────
  const yawRad = extractYaw(transformMatrix);
  const yawDeg = yawRad * (180 / Math.PI);
  const absYaw = Math.abs(yawDeg);

  const farAlpha = absYaw > YAW_FADE_START_DEG
    ? Math.max(0.05, 1 - (absYaw - YAW_FADE_START_DEG) / (YAW_FADE_END_DEG - YAW_FADE_START_DEG))
    : 1.0;

  // Positive yaw = face turns camera-left → right ear goes far side
  const rightAlpha = yawDeg >  YAW_FADE_START_DEG ? farAlpha : 1.0;
  const leftAlpha  = yawDeg < -YAW_FADE_START_DEG ? farAlpha : 1.0;

  // ── Foreshortening: yaw-based X scale ────────────────────────────────────
  // When head turns sideways, earring appears narrower on the near-side.
  // Near-side ear: full width. Far-side ear: compressed toward profile.
  const cosFrontal = Math.max(0.25, Math.cos(yawRad));
  const nearFore   = 1.0;     // near-side always full width
  const farFore    = cosFrontal; // far-side compressed

  const rightFore = yawDeg >  YAW_FADE_START_DEG ? farFore   : nearFore;
  const leftFore  = yawDeg < -YAW_FADE_START_DEG ? farFore   : nearFore;

  return {
    right: {
      x: rightX, y: rightLobeY, scale: earringH, rotation: tilt,
      visible: rightEarDetected, alpha: rightAlpha,
      foreshortening: rightFore,
    },
    left: {
      x: leftX,  y: leftLobeY,  scale: earringH, rotation: tilt,
      visible: leftEarDetected,  alpha: leftAlpha,
      foreshortening: leftFore,
    },
  };
}

function hiddenTransform(): EarringTransform {
  const h = { x: 0, y: 0, scale: 0, rotation: 0, visible: false, alpha: 0, foreshortening: 1 };
  return { left: { ...h }, right: { ...h } };
}
