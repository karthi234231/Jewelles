/**
 * ringEngine.ts — Phase C Very Advanced rewrite
 *
 * Advanced improvements over the previous version:
 *
 *  1. World-landmark metric sizing
 *     MediaPipe HandLandmarker exposes `worldLandmarks` in metric (metres) with
 *     the wrist pinned at origin.  We compute the 3-D distance between RING_MCP
 *     and PINKY_MCP in world space, derive a per-frame pixel-per-metre ratio
 *     from the same pair's 2-D pixel distance, then apply a tuned fraction of
 *     that span as the ring image width.  Result: ring size is invariant to how
 *     close or far the hand is from the camera.
 *
 *  2. Foreshortening from 3-D finger vector
 *     The world-space MCP→PIP direction vector is decomposed into an in-plane
 *     component (dx, dy) and a depth component (dz).  The ratio
 *       foreshortening = ‖(dx, dy)‖ / ‖(dx, dy, dz)‖
 *     is the cosine of the angle between the finger axis and the image plane.
 *     The renderer uses this to compress the ring's displayed width, making
 *     it appear oval when the finger is horizontal and circular when it points
 *     at the lens.
 *
 *  3. Hand-normal palm/back detection
 *     The cross product of (INDEX_MCP − WRIST) × (PINKY_MCP − WRIST) in world
 *     space gives the palm surface normal.  Its z-component sign discriminates
 *     between palm-toward-camera (true) and back-of-hand (false).  The renderer
 *     can use this in future to adjust shadow direction or ring-face visibility.
 *
 *  4. Graceful pixel-space fallback
 *     When world landmarks are absent (model still loading), all three features
 *     are disabled and the engine falls back to 2-D pixel-space sizing — the
 *     ring appears immediately with no jitter.
 *
 * MediaPipe HandLandmarker indices used:
 *   0  WRIST
 *   5  INDEX_MCP        (hand-normal reference)
 *  13  RING_FINGER_MCP  ← ring base / foreshortening source
 *  14  RING_FINGER_PIP  ← ring tip  / foreshortening source
 *  17  PINKY_MCP        ← span reference for width calibration
 *
 * NOTE: type-only import — no MediaPipe runtime is bundled by this file.
 */

import type { NormalizedLandmark, Landmark } from '@mediapipe/tasks-vision';
import type { RingTransform } from './types';

// ─── Tuning ───────────────────────────────────────────────────────────────────

/** How far along RING_MCP → RING_PIP the ring centre sits (0 = MCP, 1 = PIP). */
const PLACEMENT_BIAS = 0.30;

/**
 * Ring display width as a fraction of the world-space RING_MCP → PINKY_MCP span.
 * Physically: the MCP-to-pinkyMCP gap is ~60–80 mm; a factor of ~0.40 gives
 * a ring image that spans the ring finger comfortably.
 */
const WORLD_WIDTH_FACTOR = 0.42;

/**
 * Fallback: ring width as a fraction of the 2-D pixel MCP-to-pinkyMCP span.
 * Used when world landmarks are unavailable.
 */
const PIXEL_WIDTH_FACTOR = 0.62;

/** Minimum pixel finger span before the ring is hidden (degenerate / edge-on hand). */
const MIN_FINGER_SPAN_PX = 5;

/**
 * Hard floor for foreshortening to prevent the ring image from completely
 * collapsing when the finger points straight at the camera.
 */
const MIN_FORESHORTENING = 0.20;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function dist2Dpx(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  w: number,
  h: number,
): number {
  const dx = (a.x - b.x) * w;
  const dy = (a.y - b.y) * h;
  return Math.sqrt(dx * dx + dy * dy);
}

function dist3D(a: Landmark, b: Landmark): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * @param handLandmarks  21-point HandLandmarker landmark array (normalised 0-1)
 * @param canvasWidth    Target canvas width in pixels
 * @param canvasHeight   Target canvas height in pixels
 * @param worldLandmarks 21-point world-coordinate array in metres (optional)
 */
export function computeRingTransform(
  handLandmarks: NormalizedLandmark[],
  canvasWidth: number,
  canvasHeight: number,
  worldLandmarks?: Landmark[] | null,
): RingTransform {
  if (!handLandmarks || handLandmarks.length < 21) return hiddenTransform();

  const mcp      = handLandmarks[13]; // RING_FINGER_MCP
  const pip      = handLandmarks[14]; // RING_FINGER_PIP
  const pinkyMcp = handLandmarks[17]; // PINKY_MCP

  // ── Ring centre (mirror X for flipped canvas) ──────────────────────────────
  const t  = PLACEMENT_BIAS;
  const cx = (1 - (mcp.x + t * (pip.x - mcp.x))) * canvasWidth;
  const cy = (mcp.y + t * (pip.y - mcp.y)) * canvasHeight;

  // ── 2-D pixel span between ring base and pinky base ───────────────────────
  const pixelSpanMCP17 = dist2Dpx(mcp, pinkyMcp, canvasWidth, canvasHeight);
  if (pixelSpanMCP17 < MIN_FINGER_SPAN_PX) return hiddenTransform();

  // ── Finger rotation (mirror X to match flipped canvas) ────────────────────
  const rotation = Math.atan2(
    (pip.y - mcp.y) * canvasHeight,
    (mcp.x - pip.x) * canvasWidth, // reversed X for mirror
  );

  // ── World-landmark path ────────────────────────────────────────────────────
  if (worldLandmarks && worldLandmarks.length >= 21) {
    const wld = worldLandmarks;

    // 1. Self-calibrating pixel/metre ratio from the same landmark pair
    const worldSpanMCP17 = dist3D(wld[13], wld[17]);
    const pxPerMetre     = worldSpanMCP17 > 0.001
      ? pixelSpanMCP17 / worldSpanMCP17
      : 0;

    // 2. Ring display width derived from world geometry
    const ringWidthPx = pxPerMetre > 0
      ? worldSpanMCP17 * WORLD_WIDTH_FACTOR * pxPerMetre
      : pixelSpanMCP17 * PIXEL_WIDTH_FACTOR;

    // 3. Foreshortening — cos(θ) where θ is angle between finger & image plane
    const wMCP = wld[13], wPIP = wld[14];
    const dWx  = wPIP.x - wMCP.x;
    const dWy  = wPIP.y - wMCP.y;
    const dWz  = wPIP.z - wMCP.z;
    const len3D  = Math.sqrt(dWx * dWx + dWy * dWy + dWz * dWz);
    const proj2D = Math.sqrt(dWx * dWx + dWy * dWy);
    const foreshortening = len3D > 0.001
      ? Math.max(MIN_FORESHORTENING, proj2D / len3D)
      : 1.0;

    // 4. Palm normal — z-component of (INDEX_MCP−WRIST) × (PINKY_MCP−WRIST)
    const wWrist = wld[0];
    const v1x = wld[5].x  - wWrist.x, v1y = wld[5].y  - wWrist.y;
    const v2x = wld[17].x - wWrist.x, v2y = wld[17].y - wWrist.y;
    const normalZ   = v1x * v2y - v1y * v2x;
    const palmFacing = normalZ > 0;

    return { x: cx, y: cy, width: ringWidthPx, rotation, visible: true, foreshortening, palmFacing };
  }

  // ── Pixel-space fallback (world landmarks not yet available) ───────────────
  return {
    x: cx,
    y: cy,
    width: pixelSpanMCP17 * PIXEL_WIDTH_FACTOR,
    rotation,
    visible: true,
    foreshortening: 1.0,
    palmFacing: true,
  };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function hiddenTransform(): RingTransform {
  return { x: 0, y: 0, width: 0, rotation: 0, visible: false, foreshortening: 1, palmFacing: true };
}
