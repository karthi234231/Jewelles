/**
 * useOneEuroFilter.ts
 *
 * React hook that provides a One-Euro filter for smoothing noisy time-series
 * values (e.g. landmark x/y coordinates from MediaPipe).
 *
 * Algorithm reference:
 *   Casiez, G., Roussel, N., & Vogel, D. (2012).
 *   "1€ Filter: A Simple Speed-Based Low-Pass Filter for Noisy Input in
 *   Interactive Systems." CHI 2012.
 *   http://cristal.univ-lille.fr/~casiez/1euro/
 *
 * Key idea:
 *   • Estimate the instantaneous speed of the signal.
 *   • Use a higher cut-off frequency (less smoothing) when speed is high
 *     so fast movements are reproduced with low lag.
 *   • Use a lower cut-off frequency (more smoothing) when speed is low
 *     to suppress jitter during near-static poses.
 *
 * Default parameters (tuned for face/hand landmark smoothing at ~30 fps):
 *   minCutoff = 1.0   (Hz) — smoothing at rest
 *   beta      = 0.007       — speed coefficient (larger = less lag)
 *   dCutoff   = 1.0   (Hz) — cut-off for the speed estimate itself
 *
 * Usage:
 *   const xFilter = useOneEuroFilter();
 *   const smoothX = xFilter.filter(rawX, performance.now() / 1000);
 */

import { useCallback, useRef } from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface OneEuroFilterHandle {
  /**
   * Filter a single scalar value.
   *
   * @param value     The raw (noisy) input value.
   * @param timestamp Monotonic timestamp **in seconds** (e.g. performance.now() / 1000).
   * @returns         The smoothed output value.
   */
  filter: (value: number, timestamp: number) => number;
  /** Reset internal state (e.g. on camera switch or model reinit). */
  reset: () => void;
}

// ─── Low-pass filter primitive ────────────────────────────────────────────────

/**
 * Single-pole low-pass filter.
 *
 *   y[n] = α · x[n] + (1 − α) · y[n−1]
 *
 * where α = 2π·f_c·T / (2π·f_c·T + 1)  and T = sampling period.
 */
function alpha(cutoff: number, dt: number): number {
  const tau = 1.0 / (2.0 * Math.PI * cutoff);
  return 1.0 / (1.0 + tau / dt);
}

// ─── Mutable filter state ─────────────────────────────────────────────────────

interface FilterState {
  prevValue:     number | null;
  prevDerivative: number;
  prevTimestamp: number | null;
}

function createState(): FilterState {
  return { prevValue: null, prevDerivative: 0, prevTimestamp: null };
}

// ─── Core One-Euro step (pure function) ───────────────────────────────────────

function oneEuroStep(
  state: FilterState,
  value: number,
  timestamp: number,
  minCutoff: number,
  beta: number,
  dCutoff: number,
): number {
  // First call — return the raw value unchanged and seed the state.
  if (state.prevTimestamp === null || state.prevValue === null) {
    state.prevValue     = value;
    state.prevTimestamp = timestamp;
    return value;
  }

  // Elapsed time since last sample (seconds); guard against zero.
  const dt = Math.max(1e-6, timestamp - state.prevTimestamp);

  // ── Step 1: Low-pass filter the derivative (speed estimate) ──────────────
  const rawDerivative  = (value - state.prevValue) / dt;
  const dAlpha         = alpha(dCutoff, dt);
  const smoothDerivative =
    dAlpha * rawDerivative + (1 - dAlpha) * state.prevDerivative;

  // ── Step 2: Adaptive cut-off frequency ───────────────────────────────────
  const adaptiveCutoff = minCutoff + beta * Math.abs(smoothDerivative);

  // ── Step 3: Low-pass filter the signal with the adaptive cut-off ─────────
  const a            = alpha(adaptiveCutoff, dt);
  const smoothValue  = a * value + (1 - a) * state.prevValue;

  // ── Update state ─────────────────────────────────────────────────────────
  state.prevValue      = smoothValue;
  state.prevDerivative = smoothDerivative;
  state.prevTimestamp  = timestamp;

  return smoothValue;
}

// ─── React hook ───────────────────────────────────────────────────────────────

/**
 * @param minCutoff Minimum cut-off frequency in Hz (default 1.0).
 *                  Lower values = smoother at rest, more lag during fast motion.
 * @param beta      Speed coefficient (default 0.007).
 *                  Higher values = less lag during fast motion.
 * @param dCutoff   Cut-off frequency for the derivative LP filter (default 1.0).
 */
export function useOneEuroFilter(
  minCutoff = 1.0,
  beta      = 0.007,
  dCutoff   = 1.0,
): OneEuroFilterHandle {
  const stateRef = useRef<FilterState>(createState());

  const filter = useCallback(
    (value: number, timestamp: number): number =>
      oneEuroStep(stateRef.current, value, timestamp, minCutoff, beta, dCutoff),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minCutoff, beta, dCutoff],
  );

  const reset = useCallback((): void => {
    stateRef.current = createState();
  }, []);

  return { filter, reset };
}
