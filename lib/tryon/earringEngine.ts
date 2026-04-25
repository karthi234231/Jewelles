/**
 * earringEngine.ts
 *
 * Computes EarringTransform from a MediaPipe FaceMesh 478-landmark array.
 *
 * Landmark indices used (normalised 0-1 coordinates, z is relative depth):
 *   Left  ear lobe cluster : 127, 234, 162, 132, 177
 *   Right ear lobe cluster : 356, 454, 389, 361, 397
 *   Left  eye outer corner : 33
 *   Right eye outer corner : 263
 *   Nose tip               : 1   (used for face-width reference)
 *   Left  face edge        : 234
 *   Right face edge        : 454
 *
 * NOTE: This file is browser-only.  The NormalizedLandmark type is imported
 * via a type-only import so it is erased at compile time and does not pull
 * in any @mediapipe runtime code during SSR.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { EarringTransform } from './types';

// ─── Tuning constants ─────────────────────────────────────────────────────────

/** Minimum normalised face width (face edge landmark span) required to render. */
const MIN_FACE_WIDTH_NORM = 0.12;

/**
 * Base scale: earring image will be rendered at this fraction of the canvas
 * height when the face is at the "reference" depth (z ≈ 0).
 */
const BASE_SCALE_FACTOR = 0.18;

/**
 * Depth sensitivity: how much the z value of the lobe cluster adjusts scale.
 * MediaPipe z is negative when closer → we invert so closer = larger.
 */
const DEPTH_SCALE_SENSITIVITY = 0.35;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Average a cluster of landmark indices into a single {x, y, z} centroid. */
function centroid(
  lm: NormalizedLandmark[],
  indices: number[],
): { x: number; y: number; z: number } {
  let sx = 0, sy = 0, sz = 0;
  for (const i of indices) {
    sx += lm[i].x;
    sy += lm[i].y;
    sz += lm[i].z ?? 0;
  }
  const n = indices.length;
  return { x: sx / n, y: sy / n, z: sz / n };
}

/** Return the 2-D angle (radians) of the vector from point a to point b. */
function angle2D(
  ax: number, ay: number,
  bx: number, by: number,
): number {
  return Math.atan2(by - ay, bx - ax);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Compute pixel-space placement for left and right earrings.
 *
 * @param landmarks   478-point FaceMesh landmark array (normalised 0-1)
 * @param canvasWidth  Target canvas width in pixels
 * @param canvasHeight Target canvas height in pixels
 */
export function computeEarringTransform(
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
): EarringTransform {
  // ── Safety guard ──────────────────────────────────────────────────────────
  if (!landmarks || landmarks.length < 478) {
    return hiddenTransform();
  }

  // ── Face width check: if too narrow the face is turned / too far away ─────
  const leftEdgeX  = landmarks[234].x;
  const rightEdgeX = landmarks[454].x;
  const faceWidthNorm = Math.abs(rightEdgeX - leftEdgeX);

  if (faceWidthNorm < MIN_FACE_WIDTH_NORM) {
    return hiddenTransform();
  }

  // ── Ear lobe centroids ────────────────────────────────────────────────────
  const leftLobeLandmarks  = [127, 234, 162, 132, 177];
  const rightLobeLandmarks = [356, 454, 389, 361, 397];

  const leftLobe  = centroid(landmarks, leftLobeLandmarks);
  const rightLobe = centroid(landmarks, rightLobeLandmarks);

  // ── Head tilt from eye corners ────────────────────────────────────────────
  const leftEye  = landmarks[33];
  const rightEye = landmarks[263];
  const headTilt = angle2D(leftEye.x, leftEye.y, rightEye.x, rightEye.y);

  // ── Depth-based scale ─────────────────────────────────────────────────────
  // z is normalised and generally negative when closer; we treat the average
  // lobe z as a proxy for distance.  Clamp to avoid extreme values.
  const avgZ       = (leftLobe.z + rightLobe.z) / 2;
  const depthScale = Math.max(0.4, Math.min(2.0, 1.0 - avgZ * DEPTH_SCALE_SENSITIVITY));

  const baseScale = canvasHeight * BASE_SCALE_FACTOR * depthScale;

  // ── Pixel coordinates (mirror X — canvas is drawn flipped) ──────────────
  const toPixel = (nx: number, ny: number) => ({
    px: (1 - nx) * canvasWidth,
    py: ny * canvasHeight,
  });

  const { px: lx, py: ly } = toPixel(leftLobe.x, leftLobe.y);
  const { px: rx, py: ry } = toPixel(rightLobe.x, rightLobe.y);

  // Negate headTilt X component for mirrored canvas
  const mirroredTilt = Math.atan2(rightEye.y - leftEye.y, leftEye.x - rightEye.x);

  // ── Per-side visibility: hide if lobe is near the face-edge (turned head) ─
  const leftVisible  = leftLobe.x  > leftEdgeX  + 0.01;
  const rightVisible = rightLobe.x < rightEdgeX - 0.01;

  return {
    left: {
      x: lx,
      y: ly,
      scale: baseScale,
      rotation: mirroredTilt,
      visible: leftVisible,
    },
    right: {
      x: rx,
      y: ry,
      scale: baseScale,
      rotation: mirroredTilt,
      visible: rightVisible,
    },
  };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function hiddenTransform(): EarringTransform {
  const hidden = { x: 0, y: 0, scale: 1, rotation: 0, visible: false };
  return { left: { ...hidden }, right: { ...hidden } };
}
