// ─── Jewelry Try-On: Core Type Definitions ────────────────────────────────────

export type JewelryType = 'earring' | 'ring' | 'necklace' | 'bangle';

export interface TryOnAsset {
  id: string;
  name: string;
  type: JewelryType;
  /** URL pointing to a transparent PNG of the jewelry item */
  imageUrl: string;
  thumbnailUrl?: string;
  price?: number;
  productId?: string;
  metal?: 'gold' | 'silver' | 'rose-gold';
  /**
   * Gem type — enables animated sparkle overlay in the renderer.
   * Set on assets that contain a visible gemstone (diamond, ruby, etc.).
   */
  gemType?: 'diamond' | 'ruby' | 'emerald' | 'sapphire' | 'pearl';
  /**
   * Real-world height of the jewelry piece in millimetres.
   * When provided, the earring engine uses iris-depth estimation to derive a
   * physically correct pixel scale (prevents size drift as user moves closer/
   * farther from the camera).  Leave undefined to use the default proportional
   * scaling (inter-ear distance).
   */
  physicalHeightMM?: number;
}

// ─── Landmark Primitives ───────────────────────────────────────────────────────

export interface Landmark2D {
  x: number;
  y: number;
}

export interface Landmark3D {
  x: number;
  y: number;
  z: number;
}

// ─── Per-Jewelry Transform Types ──────────────────────────────────────────────

export interface EarringAnchor {
  /** Canvas pixel X of the anchor point */
  x: number;
  /** Canvas pixel Y of the anchor point */
  y: number;
  /** Height in pixels the earring image should be rendered at */
  scale: number;
  /** Rotation in radians (positive = clockwise) */
  rotation: number;
  /** Whether this anchor is currently reliable enough to render */
  visible: boolean;
  /** Opacity 0–1 — reduced when ear is on far side of turned head */
  alpha: number;
  /**
   * Yaw-based X foreshortening factor ∈ [0.25, 1.0].
   * 1.0 = near-side (full width), <1 = far-side earring appears narrower.
   * Applied to drawW in the renderer so earring "turns" with the head.
   */
  foreshortening?: number;
}

export interface EarringTransform {
  left: EarringAnchor;
  right: EarringAnchor;
}

export interface RingTransform {
  /** Canvas pixel X of the ring centre */
  x: number;
  /** Canvas pixel Y of the ring centre */
  y: number;
  /** Pixel width the ring image should be rendered at (pre-foreshortening) */
  width: number;
  /** Rotation of the finger segment in radians */
  rotation: number;
  visible: boolean;
  /**
   * Foreshortening factor ∈ [0, 1]:
   *   1.0 = finger lies in image plane (ring appears as expected oval)
   *   0.0 = finger points directly at camera (ring would appear circular)
   * Computed from the 3D world-space MCP→PIP vector via cos(θ).
   * Falls back to 1.0 when world landmarks are unavailable.
   */
  foreshortening: number;
  /** True = palm faces camera; false = back-of-hand faces camera. */
  palmFacing: boolean;
}

export interface NecklaceTransform {
  /**
   * Array of 7 canvas-pixel anchor points that describe the drape curve
   * from left shoulder → chin → right shoulder (left-to-right order).
   */
  points: Array<{ x: number; y: number }>;
  /** Overall scale multiplier (1.0 = reference size) */
  scale: number;
  visible: boolean;
}

export interface BangleTransform {
  x: number;       // canvas pixel X of wrist center (mirrored)
  y: number;       // canvas pixel Y of wrist center
  width: number;   // pixel width to render the bangle
  rotation: number; // radians
  visible: boolean;
}

// ─── Session / State Types ────────────────────────────────────────────────────

export interface TryOnMode {
  type: JewelryType | null;
  asset: TryOnAsset | null;
}

export interface TryOnState {
  isActive: boolean;
  isLoading: boolean;
  activeItems: Map<JewelryType, TryOnAsset>;
  error: string | null;
  /** Measured frames-per-second of the render loop */
  fps: number;
}

/**
 * Device performance tier used to gate model complexity and canvas resolution.
 * - high  : desktop / flagship mobile  (full-res, all models)
 * - mid   : mid-range mobile           (720 p, face + hand)
 * - low   : low-end / throttled        (480 p, face only)
 */
export type DeviceTier = 'high' | 'mid' | 'low';
