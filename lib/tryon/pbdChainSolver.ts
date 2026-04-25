/**
 * pbdChainSolver.ts — Position Based Dynamics necklace chain simulation
 *
 * Mathematical foundation:
 *   PBD (Müller et al., 2007) skips force→velocity→position integration entirely.
 *   Instead it predicts positions via gravity, then iteratively projects constraints
 *   (distance constraints between adjacent links) until they are satisfied.
 *
 *   This is unconditionally stable at any stiffness, unlike explicit spring-mass
 *   (which blows up at high k) or RK4 (which needs Δt << √(m/k) for stiff chains).
 *
 *   Per-iteration update for constraint (i, j) with rest length L₀:
 *     d    = p_j − p_i
 *     dist = |d|
 *     Δ    = (dist − L₀) / dist
 *     p_i += +0.5 · stiffness · Δ · d   (unless pinned)
 *     p_j += −0.5 · stiffness · Δ · d   (unless pinned)
 *
 *   More iterations = stiffer chain (Δt-independent stability).
 *
 * Necklace geometry:
 *   N_NODES = 40 nodes spanning shoulder-to-shoulder (~35 cm at 0.9 cm spacing)
 *   Top 2 nodes are pinned to MediaPipe Pose landmark positions each frame.
 *   Pendant (if any) attached to the lowest Y node.
 *   Chest collider: sphere at estimated sternum position, radius = 8 cm.
 *
 * Usage:
 *   const solver = new PBDChainSolver(40);
 *   // Each frame:
 *   solver.pinTopNodes(leftShoulderPx, rightShoulderPx, canvasW, canvasH);
 *   solver.step(dt);
 *   const positions = solver.getPositions(); // Vec2[] for rendering
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Vec2 { x: number; y: number }

interface PBDNode {
  x:  number;  // current position x (canvas pixels)
  y:  number;  // current position y (canvas pixels)
  px: number;  // previous position x (for Verlet velocity)
  py: number;  // previous position y
  pinned: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

/** Gravity in px/s² (downward = +Y in canvas space). */
const GRAVITY_Y = 980;   // ~1g in "pixel gravity" — tuned for canvas scale

/** Air friction / velocity damping per step. */
const DAMPING = 0.018;

/** Number of constraint-projection iterations. Higher = stiffer chain. */
const ITERATIONS = 12;

/** Chain stiffness factor applied to each constraint correction. */
const STIFFNESS = 0.95;

/** Maximum integration sub-step size (s). Prevents energy injection at large Δt. */
const MAX_SUB_DT = 0.016; // 60 Hz max sub-step

// ─── PBDChainSolver ───────────────────────────────────────────────────────────

export class PBDChainSolver {
  private nodes:      PBDNode[];
  private restLen:    number;   // rest length between adjacent nodes (px)
  private nNodes:     number;

  /** Sternum sphere collider: updated each frame from pose landmarks. */
  private sternumX = 0;
  private sternumY = 0;
  private sternumR = 0; // 0 = disabled

  constructor(nNodes = 40, restLengthPx = 9) {
    this.nNodes  = nNodes;
    this.restLen = restLengthPx;
    this.nodes   = [];
    for (let i = 0; i < nNodes; i++) {
      this.nodes.push({ x: 0, y: 0, px: 0, py: 0, pinned: i < 2 });
    }
  }

  /**
   * Pin the first and last nodes to the left/right shoulder positions.
   * Call every frame BEFORE step().
   *
   * @param leftPx   Canvas pixel position of left shoulder (anatomical left = canvas right after mirror)
   * @param rightPx  Canvas pixel position of right shoulder (anatomical right = canvas left)
   */
  pinTopNodes(leftPx: Vec2, rightPx: Vec2): void {
    // Pin node 0 to rightPx (canvas left = anatomical right shoulder)
    this.nodes[0].x = rightPx.x;
    this.nodes[0].y = rightPx.y;
    this.nodes[0].px = rightPx.x;
    this.nodes[0].py = rightPx.y;
    this.nodes[0].pinned = true;

    // Pin last node to leftPx (canvas right = anatomical left shoulder)
    const last = this.nNodes - 1;
    this.nodes[last].x = leftPx.x;
    this.nodes[last].y = leftPx.y;
    this.nodes[last].px = leftPx.x;
    this.nodes[last].py = leftPx.y;
    this.nodes[last].pinned = true;
  }

  /**
   * Update sternum sphere collider position.
   * Sternum estimate: midpoint between shoulders, 15% of chest height below.
   * Call every frame, or omit to disable chest collision.
   */
  setSternumCollider(midX: number, midY: number, chestHeightPx: number): void {
    this.sternumX = midX;
    this.sternumY = midY + chestHeightPx * 0.15;
    this.sternumR = chestHeightPx * 0.12; // sternum sphere radius ≈ 12% chest height
  }

  /**
   * Advance simulation by dt seconds.
   * Uses sub-stepping for stability at low frame rates.
   */
  step(dt: number): void {
    // Sub-step for stability
    let remaining = Math.min(dt, 0.1);
    while (remaining > 0) {
      const subDt = Math.min(remaining, MAX_SUB_DT);
      this.substep(subDt);
      remaining -= subDt;
    }
  }

  private substep(dt: number): void {
    const dt2 = dt * dt;

    // ── 1. Predict positions (Verlet integration + gravity) ─────────────────
    for (const n of this.nodes) {
      if (n.pinned) continue;
      // Velocity from previous position delta
      const vx = (n.x - n.px) * (1 - DAMPING);
      const vy = (n.y - n.py) * (1 - DAMPING);
      n.px = n.x;
      n.py = n.y;
      // Gravity along +Y (canvas downward)
      n.x += vx + 0;
      n.y += vy + GRAVITY_Y * dt2;
    }

    // ── 2. Project distance constraints (ITERATIONS times) ──────────────────
    for (let iter = 0; iter < ITERATIONS; iter++) {
      for (let i = 0; i < this.nNodes - 1; i++) {
        const a = this.nodes[i];
        const b = this.nodes[i + 1];

        const dx   = b.x - a.x;
        const dy   = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1e-6) continue;

        const correction = STIFFNESS * (dist - this.restLen) / dist;
        const wx = dx * correction * 0.5;
        const wy = dy * correction * 0.5;

        if (!a.pinned) { a.x += wx; a.y += wy; }
        if (!b.pinned) { b.x -= wx; b.y -= wy; }
      }

      // ── 3. Chest sphere collider ─────────────────────────────────────────
      if (this.sternumR > 0) {
        for (const n of this.nodes) {
          if (n.pinned) continue;
          const dx = n.x - this.sternumX;
          const dy = n.y - this.sternumY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < this.sternumR && dist > 0) {
            // Push node to surface of sternum sphere
            const factor = (this.sternumR - dist) / dist;
            n.x += dx * factor;
            n.y += dy * factor;
          }
        }
      }
    }
  }

  /**
   * Returns current node positions as Vec2[].
   * Caller renders these as a necklace curve.
   */
  getPositions(): Vec2[] {
    return this.nodes.map(n => ({ x: n.x, y: n.y }));
  }

  /**
   * Returns the position of the bottom-most node (pendant attachment point).
   */
  getPendantAnchor(): Vec2 {
    let lowest = this.nodes[0];
    for (const n of this.nodes) {
      if (!n.pinned && n.y > lowest.y) lowest = n;
    }
    return { x: lowest.x, y: lowest.y };
  }

  /**
   * Returns the midpoint of the chain (index nNodes/2).
   */
  getMidpoint(): Vec2 {
    const mid = this.nodes[Math.floor(this.nNodes / 2)];
    return { x: mid.x, y: mid.y };
  }

  /**
   * Reset all nodes to an initialised catenary (natural hanging shape).
   * Call when necklace is first activated or after tracking is lost.
   *
   * @param leftPx  Left pin position (canvas px)
   * @param rightPx Right pin position (canvas px)
   */
  reset(leftPx: Vec2, rightPx: Vec2): void {
    for (let i = 0; i < this.nNodes; i++) {
      const t  = i / (this.nNodes - 1);
      // Linear interpolation between pins + catenary sag (parabola approximation)
      const bx = rightPx.x + (leftPx.x - rightPx.x) * t;
      const by = rightPx.y + (leftPx.y - rightPx.y) * t;
      // Catenary sag: maximal at t=0.5, zero at endpoints
      const sag = 4 * t * (1 - t) * this.restLen * this.nNodes * 0.10;
      this.nodes[i].x  = bx;
      this.nodes[i].y  = by + sag;
      this.nodes[i].px = bx;
      this.nodes[i].py = by + sag;
      this.nodes[i].pinned = i === 0 || i === this.nNodes - 1;
    }
  }

  /** Release all pins (call when tracking is lost). */
  unpin(): void {
    for (const n of this.nodes) n.pinned = false;
  }
}
