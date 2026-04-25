/**
 * snapshotQuality.ts — Phase D: Snapshot Quality Gate
 *
 * Assesses the current camera frame quality before saving a snapshot.
 * Four independent metrics are scored 0–100 and combined into an overall grade.
 *
 * ── Blur detection (Laplacian variance) ───────────────────────────────────────
 * The standard machine-vision sharpness metric.  We sample a 128 × 128 crop
 * from the canvas centre, apply a discrete Laplacian kernel ( [0,1,0;1,-4;1;0,1,0] ),
 * and compute the variance of the response.  High variance ↔ sharp; low ↔ blurry.
 * Reference: Pech-Pacheco et al. (2000).  Threshold from GemGaze 2025: > 300 = sharp.
 *
 * ── Face centering ─────────────────────────────────────────────────────────────
 * Using the mirrored face-oval ear-root landmarks we estimate the face centre X
 * and how far it deviates from the canvas centre.  A centred face gives a clean,
 * frame-worthy snapshot.
 *
 * ── Face size ──────────────────────────────────────────────────────────────────
 * The normalised inter-ear width (how large the face appears).  Too small = user
 * is too far away; too large = almost filling the frame.  Sweet spot: 25–75 %.
 *
 * ── Head yaw ───────────────────────────────────────────────────────────────────
 * Extracted from the 4 × 4 facialTransformationMatrix.  A frontal face gives the
 * most realistic-looking jewelry overlay.  Yaw > 30° degrades necklace accuracy.
 *
 * NOTE: `canvas.getContext('2d').getImageData()` triggers a GPU→CPU readback.
 * Call this function at most once every 15–30 render frames to avoid performance issues.
 */

import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface QualityResult {
  /** 0–100: Laplacian variance of center crop — higher = sharper */
  blurScore: number;
  /** 0–100: face centre deviation from canvas centre */
  centerScore: number;
  /** 0–100: face occupies a good fraction of the frame */
  sizeScore: number;
  /** 0–100: penalty for head turn angle */
  yawScore: number;
  /** Weighted composite of all four metrics (0–100) */
  overall: number;
  /** true when overall >= 60 */
  isGood: boolean;
  grade: 'excellent' | 'good' | 'fair' | 'poor';
  /** Short hints shown to the user beneath the quality bar */
  warnings: string[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

/** Side length of the centre crop sampled for blur detection. */
const SAMPLE_SIZE = 128;

/**
 * Laplacian variance thresholds.
 * < LOW  → blurry (score scales 0–50)
 * LOW-HIGH → acceptable (score scales 50–85)
 * > HIGH  → sharp (score scales 85–100)
 */
const VAR_LOW  = 80;
const VAR_HIGH = 350;

/** Overall score threshold to consider quality acceptable. */
const GOOD_THRESHOLD = 60;

/** Metric weights (must sum to 1). */
const W = { blur: 0.45, center: 0.25, size: 0.20, yaw: 0.10 };

// ─── Laplacian variance ───────────────────────────────────────────────────────

function laplacianVariance(rgba: Uint8ClampedArray): number {
  const N = SAMPLE_SIZE;

  // Convert to grayscale (luminance)
  const gray = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const p = i * 4;
    gray[i] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
  }

  // Discrete Laplacian kernel: [0,1,0; 1,-4,1; 0,1,0]
  let sum = 0;
  let sumSq = 0;
  const count = (N - 2) * (N - 2);

  for (let y = 1; y < N - 1; y++) {
    for (let x = 1; x < N - 1; x++) {
      const c = gray[y * N + x];
      const lap =
        gray[(y - 1) * N + x] +
        gray[(y + 1) * N + x] +
        gray[y * N + (x - 1)] +
        gray[y * N + (x + 1)] -
        4 * c;
      sum   += lap;
      sumSq += lap * lap;
    }
  }

  const mean = sum / count;
  return sumSq / count - mean * mean; // variance
}

function blurScore(variance: number): number {
  if (variance <= VAR_LOW) {
    return Math.round((variance / VAR_LOW) * 50);
  }
  if (variance <= VAR_HIGH) {
    return Math.round(50 + ((variance - VAR_LOW) / (VAR_HIGH - VAR_LOW)) * 35);
  }
  return Math.min(100, Math.round(85 + ((variance - VAR_HIGH) / 300) * 15));
}

// ─── Grade ────────────────────────────────────────────────────────────────────

function grade(overall: number): QualityResult['grade'] {
  if (overall >= 80) return 'excellent';
  if (overall >= 60) return 'good';
  if (overall >= 40) return 'fair';
  return 'poor';
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Assess the quality of a snapshot from the given canvas.
 *
 * @param canvas         The live try-on canvas element.
 * @param faceLandmarks  Optional 478-point FaceMesh array (normalised 0-1).
 *                       When supplied, centering, size, and yaw are evaluated.
 * @param transformMatrix Optional 4×4 column-major Float32Array from FaceLandmarker.
 *                       Used for yaw extraction.
 */
export function assessQuality(
  canvas: HTMLCanvasElement,
  faceLandmarks?: NormalizedLandmark[] | null,
  transformMatrix?: Float32Array | null,
): QualityResult {
  const warnings: string[] = [];
  const cw = canvas.width;
  const ch = canvas.height;

  // ── Blur score ──────────────────────────────────────────────────────────────
  let blur = 50; // neutral default if canvas is tiny
  if (cw >= SAMPLE_SIZE && ch >= SAMPLE_SIZE) {
    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      const sx = Math.floor((cw - SAMPLE_SIZE) / 2);
      const sy = Math.floor((ch - SAMPLE_SIZE) / 2);
      const imgData = ctx2d.getImageData(sx, sy, SAMPLE_SIZE, SAMPLE_SIZE);
      const variance = laplacianVariance(imgData.data);
      blur = blurScore(variance);
    }
  }
  if (blur < 45) warnings.push('Hold still');

  // ── Face metrics ────────────────────────────────────────────────────────────
  let center = 50;
  let size   = 50;
  let yaw    = 100; // no penalty when no face data

  if (faceLandmarks && faceLandmarks.length >= 478) {
    // Landmarks 234 = right ear-root, 454 = left ear-root (raw normalised space)
    const rEar = faceLandmarks[234]; // raw x ≈ 0.15–0.25 → canvas right
    const lEar = faceLandmarks[454]; // raw x ≈ 0.75–0.85 → canvas left

    // Mirrored face centre X (0-1)
    const faceCenterMirrored = 1 - (rEar.x + lEar.x) / 2;
    const offsetFromCenter   = Math.abs(faceCenterMirrored - 0.5); // 0 = perfect

    // Centering score: 0 offset → 100, 0.25+ offset → 0
    center = Math.max(0, Math.round(100 - offsetFromCenter * 400));
    if (center < 55) warnings.push('Centre your face');

    // Face size: normalised inter-ear width in raw space
    const faceWidthNorm = Math.abs(lEar.x - rEar.x);
    // Ideal: 0.22–0.70 of frame width
    if (faceWidthNorm < 0.14) {
      size = Math.round((faceWidthNorm / 0.14) * 50);
      warnings.push('Move closer');
    } else if (faceWidthNorm > 0.80) {
      size = Math.round(Math.max(0, 100 - (faceWidthNorm - 0.80) * 500));
      warnings.push('Move back');
    } else {
      // Peak score at 0.35; taper toward edges
      const ideal = 0.35;
      const dev   = Math.abs(faceWidthNorm - ideal) / (ideal);
      size = Math.max(50, Math.round(100 - dev * 40));
    }

    // Head yaw from transformation matrix
    if (transformMatrix && transformMatrix.length >= 16) {
      const yawRad = Math.atan2(transformMatrix[8], transformMatrix[10]);
      const yawDeg = Math.abs(yawRad * 180 / Math.PI);
      yaw = Math.max(0, Math.round(100 - Math.max(0, yawDeg - 10) * 3.5));
      if (yaw < 55) warnings.push('Face forward');
    }
  }

  // ── Composite ───────────────────────────────────────────────────────────────
  const overall = Math.round(
    blur   * W.blur   +
    center * W.center +
    size   * W.size   +
    yaw    * W.yaw,
  );

  return {
    blurScore:   blur,
    centerScore: center,
    sizeScore:   size,
    yawScore:    yaw,
    overall,
    isGood:  overall >= GOOD_THRESHOLD,
    grade:   grade(overall),
    warnings,
  };
}
