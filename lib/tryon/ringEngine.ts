/**
 * ringEngine.ts
 *
 * Computes RingTransform from a MediaPipe HandLandmarker 21-landmark array.
 *
 * Landmark indices (MediaPipe Hand model):
 *   0  WRIST
 *   13 RING_FINGER_MCP  — base of the ring finger
 *   14 RING_FINGER_PIP  — first knuckle of the ring finger
 *   17 PINKY_MCP        — base of the pinky (used for ring width reference)
 *
 * The ring is placed between MCP and PIP, biased 30 % toward PIP so it sits
 * on the proximal phalanx (the natural ring-wearing zone).
 *
 * NOTE: type-only import — no MediaPipe runtime is bundled by this file.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { RingTransform } from './types';

// ─── Tuning constants ─────────────────────────────────────────────────────────

/** How far along MCP→PIP the ring centre sits (0 = MCP, 1 = PIP). */
const PLACEMENT_BIAS = 0.30;

/**
 * Ring image width relative to the MCP–pinkyMCP distance.
 * 1.1 adds a slight visual overhang.
 */
const WIDTH_MULTIPLIER = 1.1;

/**
 * Depth-scale sensitivity.
 * MediaPipe hand z values are relative to the wrist and typically span
 * roughly −0.1 to +0.1 for typical use.  We clamp aggressively.
 */
const DEPTH_SCALE_SENSITIVITY = 1.5;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Euclidean distance between two normalised landmarks (pixel space). */
function dist(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  w: number,
  h: number,
): number {
  const dx = (a.x - b.x) * w;
  const dy = (a.y - b.y) * h;
  return Math.sqrt(dx * dx + dy * dy);
}

/** 2-D angle (radians) of the vector from landmark a → landmark b. */
function angle2D(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Compute pixel-space placement for a ring on the ring finger.
 *
 * @param handLandmarks  21-point HandLandmarker landmark array (normalised 0-1)
 * @param canvasWidth    Target canvas width in pixels
 * @param canvasHeight   Target canvas height in pixels
 */
export function computeRingTransform(
  handLandmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
): RingTransform {
  // ── Safety guard ──────────────────────────────────────────────────────────
  if (!handLandmarks || handLandmarks.length < 21) {
    return hiddenTransform();
  }

  const mcp      = handLandmarks[13]; // RING_FINGER_MCP
  const pip      = handLandmarks[14]; // RING_FINGER_PIP
  const pinkyMcp = handLandmarks[17]; // PINKY_MCP
  const wrist    = handLandmarks[0];  // WRIST (depth reference)

  // ── Ring centre: lerp between MCP and PIP (mirror X) ────────────────────
  const t  = PLACEMENT_BIAS;
  const cx = (1 - (mcp.x + t * (pip.x - mcp.x))) * canvasWidth;
  const cy = (mcp.y + t * (pip.y - mcp.y)) * canvasHeight;

  // ── Ring width from MCP–pinkyMCP span ────────────────────────────────────
  const fingerSpanPx = dist(mcp, pinkyMcp, canvasWidth, canvasHeight);
  const ringWidthPx  = fingerSpanPx * WIDTH_MULTIPLIER;

  // ── Finger rotation — negate dx to account for mirrored canvas ───────────
  const rotation = Math.atan2(
    (pip.y - mcp.y) * canvasHeight,
    (mcp.x - pip.x) * canvasWidth, // reversed X for mirror
  );

  // ── Depth-based scale using ring-finger MCP z ─────────────────────────────
  // z is relative to wrist; we use mcp.z directly as a proxy.
  const z          = mcp.z ?? 0;
  const depthScale = Math.max(0.5, Math.min(2.0, 1.0 - z * DEPTH_SCALE_SENSITIVITY));

  // Visibility: hide if the hand is nearly edge-on (very small finger span)
  const visible = fingerSpanPx > 5;

  return {
    x:        cx,
    y:        cy,
    width:    ringWidthPx * depthScale,
    rotation,
    visible,
  };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function hiddenTransform(): RingTransform {
  return { x: 0, y: 0, width: 0, rotation: 0, visible: false };
}
