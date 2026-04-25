/**
 * earringPendulum.ts — Physically-accurate damped pendulum for drop earrings.
 *
 * Models each earring as a rigid rod pendulum driven by horizontal acceleration
 * of the ear anchor point.  The ODE is integrated with a fixed-step 4th-order
 * Runge-Kutta solver for numerical stability at variable frame rates.
 *
 * ─── Equation of motion ─────────────────────────────────────────────────────
 *   θ̈  = −ω²·sin(θ) − 2ζω·θ̇ + (driveGain / L)·aHoriz
 *
 *   where
 *     θ        = pendulum angle from vertical (radians)
 *     ω        = natural angular frequency (2π × NATURAL_FREQ_HZ)
 *     ζ        = damping ratio
 *     aHoriz   = horizontal anchor acceleration (px/s²) — the forcing term
 *     L        = effective pendulum length (px) — scales drive force
 *
 * ─── Numerical integration ──────────────────────────────────────────────────
 *   RK4 with sub-steps ≤ MAX_SUB_DT to handle dropped frames gracefully.
 *   Each sub-step: state = [θ, θ̇], derivative = [θ̇, θ̈].
 *
 * ─── Output ─────────────────────────────────────────────────────────────────
 *   update() returns θ in radians, clamped to ±MAX_SWING.
 *   Caller adds this to the earring's structural rotation (head tilt) so the
 *   earring hangs from the lobe and swings naturally with head movement.
 */

/** Natural frequency of the pendulum (Hz). 2.5 Hz ≈ a medium-length chain. */
const NATURAL_FREQ_HZ = 2.5;
/** Angular natural frequency (rad/s). */
const OMEGA = 2 * Math.PI * NATURAL_FREQ_HZ;
/** Damping ratio ζ.  0 = no damping, 1 = critically damped.  0.18 = light sway. */
const DAMPING_RATIO = 0.18;
/** Horizontal acceleration scaling.  Larger = more swing per unit anchor movement. */
const DRIVE_GAIN = 0.07;
/** Effective pendulum length (px at reference size).  Scales drive force. */
const EFFECTIVE_LENGTH_PX = 110;
/** Maximum swing angle (radians). ±30° — prevents unnatural over-rotation. */
const MAX_SWING = Math.PI / 6;
/** Maximum sub-step size for RK4 (seconds).  Limits error during dropped frames. */
const MAX_SUB_DT = 0.008; // 125 Hz internal rate
/** Minimum anchor displacement (px) to compute acceleration.  Filters jitter. */
const MIN_ANCHOR_DELTA = 0.8;
/** Anchor velocity EMA decay per second (e-fold).  Smooths velocity estimate. */
const VEL_EMA_ALPHA = 0.25;

type State = [angle: number, angularVelocity: number];

export class EarringPendulum {
  private angle = 0;
  private angularVelocity = 0;

  /** Smoothed horizontal velocity of the anchor point (px/s). */
  private anchorVelX = 0;
  private prevAnchorX = 0;
  private prevAnchorY = 0;
  private initialized = false;

  /** Horizontal acceleration of the anchor (px/s²) — updated each frame. */
  private anchorAccelX = 0;
  private prevVelX = 0;

  // ── RK4 derivative ────────────────────────────────────────────────────────
  private derivative(s: State, accelH: number): State {
    const [theta, dTheta] = s;
    const ddTheta =
      -OMEGA * OMEGA * Math.sin(theta) -
      2 * DAMPING_RATIO * OMEGA * dTheta +
      (DRIVE_GAIN / EFFECTIVE_LENGTH_PX) * accelH;
    return [dTheta, ddTheta];
  }

  // ── Single RK4 step ───────────────────────────────────────────────────────
  private rk4Step(s: State, accelH: number, dt: number): State {
    const k1 = this.derivative(s, accelH);
    const k2 = this.derivative(
      [s[0] + k1[0] * dt * 0.5, s[1] + k1[1] * dt * 0.5],
      accelH
    );
    const k3 = this.derivative(
      [s[0] + k2[0] * dt * 0.5, s[1] + k2[1] * dt * 0.5],
      accelH
    );
    const k4 = this.derivative(
      [s[0] + k3[0] * dt, s[1] + k3[1] * dt],
      accelH
    );
    return [
      s[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
      s[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
    ];
  }

  /**
   * Advance the pendulum by one frame.
   *
   * @param anchorX  Current lobe X in canvas pixels (mirrored frame).
   * @param anchorY  Current lobe Y in canvas pixels.
   * @param dt       Elapsed time since last frame (seconds). Typical: 0.033.
   * @returns        Pendulum angle θ (radians) to add to structural rotation.
   */
  update(anchorX: number, anchorY: number, dt: number): number {
    // ── Clamp dt to prevent explosion on first frame / tab-switch ────────────
    const safeDt = Math.min(dt, 0.1);

    if (!this.initialized) {
      this.prevAnchorX = anchorX;
      this.prevAnchorY = anchorY;
      this.initialized = true;
      return 0;
    }

    // ── Estimate anchor horizontal velocity (EMA-smoothed) ───────────────────
    const rawVelX = (anchorX - this.prevAnchorX) / safeDt;
    const alpha = Math.min(1.0, VEL_EMA_ALPHA * safeDt * 60); // frame-rate independent
    this.anchorVelX = this.anchorVelX * (1 - alpha) + rawVelX * alpha;

    // ── Horizontal acceleration from velocity derivative ─────────────────────
    const rawAccelX = (this.anchorVelX - this.prevVelX) / safeDt;
    // Light smoothing on acceleration itself to tame noise
    this.anchorAccelX = this.anchorAccelX * 0.6 + rawAccelX * 0.4;

    this.prevAnchorX = anchorX;
    this.prevAnchorY = anchorY;
    this.prevVelX = this.anchorVelX;

    // ── Sub-stepped RK4 integration ──────────────────────────────────────────
    let remaining = safeDt;
    let s: State = [this.angle, this.angularVelocity];
    const accel = this.anchorAccelX;

    while (remaining > 1e-9) {
      const subDt = Math.min(remaining, MAX_SUB_DT);
      s = this.rk4Step(s, accel, subDt);
      remaining -= subDt;
    }

    this.angle = Math.max(-MAX_SWING, Math.min(MAX_SWING, s[0]));
    this.angularVelocity = s[1];

    return this.angle;
  }

  /** Hard-reset the pendulum (e.g. when earring type changes). */
  reset(): void {
    this.angle = 0;
    this.angularVelocity = 0;
    this.anchorVelX = 0;
    this.prevVelX = 0;
    this.anchorAccelX = 0;
    this.initialized = false;
  }
}
