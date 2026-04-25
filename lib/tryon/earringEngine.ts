/**
 * earringEngine.ts — Session 4 accuracy rewrite
 *
 * Key improvements over Session 1:
 *  1. Research-validated landmark clusters for ear-root (FACE_OVAL chain)
 *  2. Lobe Y-offset: lobes hang 10–14 % of face height below ear-root
 *  3. Scale from inter-ear distance (camera-distance-invariant) not canvas height
 *  4. Yaw extracted from 4×4 facialTransformationMatrix → far-side earring fades
 *
 * Landmark clusters (MediaPipe 478-point FACE_OVAL):
 *   Anatomical RIGHT ear root: [234, 127, 93]
 *     → raw video x ≈ 0.15–0.25  → mirrored canvas x ≈ 0.75–0.85 W (canvas RIGHT)
 *   Anatomical LEFT  ear root: [454, 323, 361]
 *     → raw video x ≈ 0.75–0.85  → mirrored canvas x ≈ 0.15–0.25 W (canvas LEFT)
 *
 * NOTE: type-only import — no MediaPipe runtime bundled here.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { EarringTransform } from './types';

// ─── Tuning ───────────────────────────────────────────────────────────────────

/** Minimum normalised face width before suppressing render. */
const MIN_FACE_WIDTH_NORM = 0.12;

/**
 * How far below the ear-root cluster the actual lobe sits, as a fraction of
 * face height (forehead-top → chin).  Research: 8–14 % depending on face shape.
 */
const LOBE_Y_OFFSET_FACTOR = 0.11;

/**
 * Earring rendered height as a fraction of the inter-ear pixel distance.
 * ~42 % produces a natural-looking size for standard drop earrings.
 * Adjust per asset style in future (studs ≈ 0.20, chandeliers ≈ 0.75).
 */
const INTER_EAR_SCALE = 0.42;

/** Yaw (degrees) beyond which the far-side ear begins to fade. */
const YAW_FADE_START_DEG = 15;
/** Yaw (degrees) at which the far-side ear is fully transparent. */
const YAW_FADE_END_DEG   = 75;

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

/**
 * Extract yaw angle (radians) from a column-major 4×4 transformation matrix.
 * Positive yaw = face turning to camera-left (user's left); negative = user's right.
 */
function extractYaw(matrix: Float32Array | null | undefined): number {
  if (!matrix || matrix.length < 16) return 0;
  // Column-major: R[0][2] = matrix[8], R[2][2] = matrix[10]
  return Math.atan2(matrix[8], matrix[10]);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * @param landmarks  478-point FaceMesh landmark array (normalised 0-1)
 * @param canvasWidth  Target canvas width in pixels
 * @param canvasHeight Target canvas height in pixels
 * @param transformMatrix  Optional 4×4 column-major Float32Array from FaceLandmarkerResult
 */
export function computeEarringTransform(
  landmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  transformMatrix?: Float32Array | null,
): EarringTransform {
  if (!landmarks || landmarks.length < 478) return hiddenTransform();

  // ── Face width guard ──────────────────────────────────────────────────────
  const faceWidthNorm = Math.abs(landmarks[454].x - landmarks[234].x);
  if (faceWidthNorm < MIN_FACE_WIDTH_NORM) return hiddenTransform();

  // ── Face height (for lobe Y offset) ──────────────────────────────────────
  const faceHeightPx = (landmarks[152].y - landmarks[10].y) * canvasHeight;
  const lobeOffsetPx = faceHeightPx * LOBE_Y_OFFSET_FACTOR;

  // ── Ear-root clusters → canvas pixels (mirror X) ─────────────────────────
  // Anatomical RIGHT → appears on canvas RIGHT (user's right ear in mirror)
  const rightRoot = centroid(landmarks, [234, 127, 93]);
  // Anatomical LEFT  → appears on canvas LEFT  (user's left ear in mirror)
  const leftRoot  = centroid(landmarks, [454, 323, 361]);

  const mirrorX = (nx: number) => (1 - nx) * canvasWidth;
  const toY     = (ny: number) => ny * canvasHeight;

  const rightX = mirrorX(rightRoot.x);
  const rightY = toY(rightRoot.y) + lobeOffsetPx;

  const leftX  = mirrorX(leftRoot.x);
  const leftY  = toY(leftRoot.y)  + lobeOffsetPx;

  // ── Inter-ear distance → earring height (camera-distance invariant) ───────
  const interEarPx = dist2D(leftX, leftY, rightX, rightY);
  const earringH   = interEarPx * INTER_EAR_SCALE;

  // ── Head tilt (roll) from eye corners — mirrored ──────────────────────────
  // Eye outer corners: 33 = right eye outer, 263 = left eye outer (anatomical)
  const eyeR = landmarks[33];
  const eyeL = landmarks[263];
  // In mirrored canvas: eyeR maps to high x, eyeL to low x
  // Tilt = angle from left-eye to right-eye in mirrored space
  const tilt = Math.atan2(
    (eyeR.y - eyeL.y) * canvasHeight,
    (eyeL.x - eyeR.x) * canvasWidth, // note: eyeL.x > eyeR.x in raw → negate for mirror
  );

  // ── Yaw-based alpha for far-side ear ──────────────────────────────────────
  const yawRad = extractYaw(transformMatrix);
  const yawDeg = yawRad * 180 / Math.PI;
  const absYaw = Math.abs(yawDeg);

  const farAlpha = absYaw > YAW_FADE_START_DEG
    ? Math.max(0.08, 1 - (absYaw - YAW_FADE_START_DEG) / (YAW_FADE_END_DEG - YAW_FADE_START_DEG))
    : 1.0;

  // Positive yaw (face turns camera-left) → right ear (canvas right) goes far
  // Negative yaw (face turns camera-right) → left ear (canvas left) goes far
  const rightAlpha = yawDeg > YAW_FADE_START_DEG  ? farAlpha : 1.0;
  const leftAlpha  = yawDeg < -YAW_FADE_START_DEG ? farAlpha : 1.0;

  // ── Per-side visibility ───────────────────────────────────────────────────
  const edgeR = landmarks[234].x; // face edge near right ear (raw, low x)
  const edgeL = landmarks[454].x; // face edge near left ear (raw, high x)
  const rightVisible = rightRoot.x > edgeR - 0.02;
  const leftVisible  = leftRoot.x  < edgeL + 0.02;

  return {
    right: { x: rightX, y: rightY, scale: earringH, rotation: tilt,  visible: rightVisible, alpha: rightAlpha },
    left:  { x: leftX,  y: leftY,  scale: earringH, rotation: tilt,  visible: leftVisible,  alpha: leftAlpha  },
  };
}

function hiddenTransform(): EarringTransform {
  const h = { x: 0, y: 0, scale: 0, rotation: 0, visible: false, alpha: 0 };
  return { left: { ...h }, right: { ...h } };
}
