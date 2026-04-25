'use client';
// lib/hooks/useTryOn.ts — Phase G orchestration
//
// Phase G adds:
//   G1. Diamond shader (chromatic dispersion via ThreeJewelryRenderer).
//   G2. MeshPhysicalMaterial for all metals (clearcoat, anisotropy).
//   G3. PBD necklace chain: ThreeJewelryRenderer.setNecklaceChain() each frame.
//   G4. dt passed to three.render() for gem shader time uniforms.
//   G5. Earring foreshortening: yaw-based X-scale fed to Three.js layer.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { TryOnAsset, TryOnState, JewelryType } from '@/lib/tryon/types';
import type { FaceLandmarkerResult, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { RenderOptions } from '@/lib/tryon/renderer';
import { useFaceMesh }       from './useFaceMesh';
import { useHandLandmarks }  from './useHandLandmarks';
import { usePoseLandmarks }  from './usePoseLandmarks';
import { useCamera }         from './useCamera';
import { useSegmenter }      from './useSegmenter';
import { useOneEuroFilter }  from './useOneEuroFilter';
import { assessQuality }     from '@/lib/tryon/snapshotQuality';
import { estimateLightAngle } from '@/lib/tryon/lightEstimator';
import { EarringPendulum }    from '@/lib/tryon/earringPendulum';
import { PBDChainSolver }     from '@/lib/tryon/pbdChainSolver';
import type { QualityResult } from '@/lib/tryon/snapshotQuality';
import type { ThreeJewelryRenderer } from '@/lib/tryon/threeJewelryRenderer';

// Re-export for consumers
export type { QualityResult };
export type SnapState = 'idle' | 'countdown' | 'done';

type Engines = typeof import('@/lib/tryon/earringEngine') &
  typeof import('@/lib/tryon/ringEngine') &
  typeof import('@/lib/tryon/necklaceEngine') &
  typeof import('@/lib/tryon/bangleEngine') &
  typeof import('@/lib/tryon/renderer');

export interface UseTryOnReturn extends TryOnState {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  setItem: (asset: TryOnAsset) => void;
  removeItem: (type: JewelryType) => void;
  clearItems: () => void;
  downloadSnapshot: () => void;
  shareSnapshot: () => Promise<void>;
  quality: QualityResult | null;
  snapState: SnapState;
  countdown: number;
  startCountdown: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

/** Known physical iris diameter (mm).  Used for iris-depth scaling. */
const IRIS_MM = 11.7;

/**
 * Approximate focal length as a fraction of video width.
 * Derived from pinhole camera model; valid for typical phone front cameras
 * at default FOV (roughly 60–70°).
 */
const FOCAL_LENGTH_RATIO = 1.2;

/** EMA coefficient for smoothing the estimated light angle (per 30-frame update). */
const LIGHT_ANGLE_EMA_ALPHA = 0.35;

/** Sparkle phase increment per frame (≈ 1.65 Hz pulse at 30 fps). */
const SPARKLE_PHASE_DELTA = 0.055;

// ── Performance throttle constants ────────────────────────────────────────────

/** Hard cap: skip frames fired faster than 30 fps (120 Hz displays, etc.). */
const FRAME_MS = 1000 / 30; // ~33.3 ms

/** Run hair segmenter every N frames. Hair barely changes frame-to-frame. */
const SEG_THROTTLE = 5;

/** Run Three.js UnrealBloom every N frames. Specular highlights change slowly. */
const BLOOM_THROTTLE = 3;

// ─── Hair-mask compositor ─────────────────────────────────────────────────────

/**
 * Apply the segmenter's hair confidence mask to an offscreen context using
 * 'destination-out' compositing.  Pixels with high hair confidence are erased
 * from the jewelry layer, making real hair appear in front of the earring /
 * necklace.
 *
 * The mask is mirrored horizontally to match the mirrored video canvas.
 */
function applyHairMask(
  ctx: OffscreenCanvasRenderingContext2D,
  maskData: Float32Array,
  maskCanvasRef: MutableRefObject<OffscreenCanvas | null>,
  canvasW: number,
  canvasH: number,
): void {
  const MASK_W = 256, MASK_H = 256;

  if (!maskCanvasRef.current) {
    maskCanvasRef.current = new OffscreenCanvas(MASK_W, MASK_H);
  }

  const maskCtx = maskCanvasRef.current.getContext('2d')!;
  const imgData = maskCtx.createImageData(MASK_W, MASK_H);
  const px      = imgData.data;

  for (let row = 0; row < MASK_H; row++) {
    for (let col = 0; col < MASK_W; col++) {
      const srcIdx       = row * MASK_W + col;
      const mirroredCol  = MASK_W - 1 - col;          // horizontal mirror
      const dstIdx       = (row * MASK_W + mirroredCol) * 4;
      // Scale confidence to [0, 255] with a ×2.5 boost so moderate hair
      // coverage fully occludes the jewelry (avoids translucent artifacts).
      px[dstIdx + 3] = Math.min(255, maskData[srcIdx] * 255 * 2.5);
    }
  }

  maskCtx.putImageData(imgData, 0, 0);

  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(maskCanvasRef.current, 0, 0, canvasW, canvasH);
  ctx.globalCompositeOperation = 'source-over';
}

// ─── Watermark helper ─────────────────────────────────────────────────────────

function createWatermarkedCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy    = document.createElement('canvas');
  copy.width    = source.width;
  copy.height   = source.height;
  const copyCtx = copy.getContext('2d')!;
  copyCtx.drawImage(source, 0, 0);

  const size = Math.max(14, Math.round(source.width * 0.028));
  copyCtx.font          = `600 ${size}px serif`;
  copyCtx.textAlign     = 'right';
  copyCtx.textBaseline  = 'bottom';
  copyCtx.shadowColor   = 'rgba(0,0,0,0.6)';
  copyCtx.shadowBlur    = 6;
  copyCtx.fillStyle     = 'rgba(197,160,89,0.92)';
  copyCtx.fillText('✦ JoJewells', source.width - 16, source.height - 16);

  return copy;
}

// ─── Angle unwrapping helper ──────────────────────────────────────────────────

/**
 * Normalise `angle` relative to `reference` so the difference lies in
 * (−π, π].  Prevents One-Euro filter discontinuities when atan2 output
 * crosses the ±π boundary (e.g. finger pointing nearly straight left).
 */
function unwrapAngle(angle: number, reference: number): number {
  let diff = angle - reference;
  if (diff >  Math.PI) diff -= 2 * Math.PI;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  return reference + diff;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTryOn(): UseTryOnReturn {
  const { videoRef, isReady, error: camError, start, stop, dimensions } = useCamera();
  const { detect: detectFace, isLoaded: faceLoaded }   = useFaceMesh();
  const { detect: detectHand, isLoaded: handLoaded }   = useHandLandmarks();
  const { detect: detectPose, isLoaded: poseLoaded }   = usePoseLandmarks();
  const { segment, isLoaded: segIsLoaded }             = useSegmenter();

  const canvasRef      = useRef<HTMLCanvasElement>(null);
  const rafIdRef       = useRef<number | null>(null);
  const enginesRef     = useRef<Engines | null>(null);
  const frameCountRef  = useRef(0);
  const fpsTimerRef    = useRef(Date.now());
  const offscreenRef   = useRef<OffscreenCanvas | null>(null);
  const maskCanvasRef  = useRef<OffscreenCanvas | null>(null);
  /** Cached 2D context — acquired once with willReadFrequently hint. */
  const ctxRef         = useRef<CanvasRenderingContext2D | null>(null);
  /** Last computed hair mask — reused across SEG_THROTTLE frames. */
  const cachedHairMask = useRef<Float32Array | null>(null);

  // ── Phase F: Three.js WebGL PBR renderer ─────────────────────────────────
  // Lazily initialised on first frame (requires browser APIs — not SSR safe).
  const threeRef = useRef<ThreeJewelryRenderer | null>(null);

  // ── Phase F: per-earring damped pendulum ──────────────────────────────────
  const pendulumL = useRef(new EarringPendulum());
  const pendulumR = useRef(new EarringPendulum());

  // ── Phase G: PBD necklace chain solver ───────────────────────────────────
  const pbdNecklaceRef = useRef(new PBDChainSolver(40, 9));
  /** True once the necklace solver has been reset with shoulder positions. */
  const pbdNecklaceInitRef = useRef(false);

  // ── Phase F: previous frame time for pendulum dt ──────────────────────────
  const prevFrameTimeRef = useRef<number | null>(null);

  // ── Phase A: earring position smoothing (One-Euro) ───────────────────────
  const earLX = useOneEuroFilter(1.0, 0.007);
  const earLY = useOneEuroFilter(1.0, 0.007);
  const earRX = useOneEuroFilter(1.0, 0.007);
  const earRY = useOneEuroFilter(1.0, 0.007);

  // ── Phase B: necklace shoulder smoothing (One-Euro) ──────────────────────
  const neckLX = useOneEuroFilter(0.8, 0.005);
  const neckLY = useOneEuroFilter(0.8, 0.005);
  const neckRX = useOneEuroFilter(0.8, 0.005);
  const neckRY = useOneEuroFilter(0.8, 0.005);

  // ── Phase E: ring + bangle ROTATION smoothing (One-Euro) ─────────────────
  // Higher minCutoff (2.0 Hz) so rotational responses stay snappy while
  // still removing single-frame atan2 jitter.
  const ringRot   = useOneEuroFilter(2.0, 0.012);
  const bangleRot = useOneEuroFilter(2.0, 0.012);

  // Bundle all filter handles in a ref to keep renderFrame deps stable.
  const filtersRef = useRef({
    earLX, earLY, earRX, earRY,
    neckLX, neckLY, neckRX, neckRY,
    ringRot, bangleRot,
  });
  filtersRef.current = {
    earLX, earLY, earRX, earRY,
    neckLX, neckLY, neckRX, neckRY,
    ringRot, bangleRot,
  };

  // ── Phase E: angle continuity refs ───────────────────────────────────────
  // Stores the FILTERED angle from the previous frame so we can unwrap the
  // raw atan2 output before feeding it into the One-Euro filter.
  const prevRingRotRef   = useRef(0);
  const prevBangleRotRef = useRef(0);

  // ── Phase E: sparkle phase (monotonically increasing) ────────────────────
  const sparklePhaseRef = useRef(0);

  // ── Phase E: estimated light angle (EMA-smoothed, updated every 30 frames) ─
  const lightAngleRef = useRef(315); // 315° = upper-right — typical portrait

  // ── Phase D: snapshot quality gate ───────────────────────────────────────
  const snapStateRef      = useRef<SnapState>('idle');
  const countdownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [quality,  setQuality]  = useState<QualityResult | null>(null);
  const [snapUi,   setSnapUi]   = useState<{ state: SnapState; count: number }>({
    state: 'idle', count: 0,
  });

  // Multi-item: ref holds assets + loaded images; state holds assets for UI.
  const activeItemsRef = useRef<
    Map<JewelryType, { asset: TryOnAsset; img: ImageBitmap }>
  >(new Map());

  const [state, setState] = useState<TryOnState>({
    isActive: false, isLoading: false,
    activeItems: new Map<JewelryType, TryOnAsset>(),
    error: null, fps: 0,
  });

  // Lazy-load all engine modules (avoids SSR import issues).
  useEffect(() => {
    async function loadEngines() {
      const [e, ri, n, b, r] = await Promise.all([
        import('@/lib/tryon/earringEngine'),
        import('@/lib/tryon/ringEngine'),
        import('@/lib/tryon/necklaceEngine'),
        import('@/lib/tryon/bangleEngine'),
        import('@/lib/tryon/renderer'),
      ]);
      enginesRef.current = { ...e, ...ri, ...n, ...b, ...r } as Engines;
    }
    loadEngines();
  }, []);

  // Cleanup countdown timer on unmount.
  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) clearTimeout(countdownTimerRef.current);
    };
  }, []);

  // Initialise Three.js renderer once on mount (browser-only, avoids SSR issues).
  // Dynamic import keeps the ~1 MB Three.js bundle out of the initial page load.
  useEffect(() => {
    let cancelled = false;
    import('@/lib/tryon/threeJewelryRenderer').then(({ ThreeJewelryRenderer }) => {
      if (!cancelled) threeRef.current = new ThreeJewelryRenderer();
    });
    return () => {
      cancelled = true;
      threeRef.current?.dispose();
      threeRef.current = null;
    };
  }, []);

  // ── setItem / removeItem / clearItems ──────────────────────────────────────

  const setItem = useCallback(async (asset: TryOnAsset) => {
    const existing = activeItemsRef.current.get(asset.type);
    if (existing && existing.asset.id === asset.id) {
      // Toggle off
      activeItemsRef.current.delete(asset.type);
      setState(s => {
        const next = new Map(s.activeItems);
        next.delete(asset.type);
        return { ...s, activeItems: next };
      });
      return;
    }

    setState(s => ({ ...s, isLoading: true }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload  = () => resolve();
        img.onerror = () => reject(new Error(`Failed to load: ${asset.imageUrl}`));
        img.src = asset.imageUrl;
      });
      const bitmap = await createImageBitmap(img);
      activeItemsRef.current.set(asset.type, { asset, img: bitmap });
      setState(s => {
        const next = new Map(s.activeItems);
        next.set(asset.type, asset);
        return { ...s, isLoading: false, activeItems: next };
      });
    } catch (err) {
      console.error('[useTryOn] Failed to load jewelry image:', err);
      setState(s => ({ ...s, isLoading: false, error: 'Failed to load jewelry image' }));
    }
  }, []);

  const removeItem = useCallback((type: JewelryType) => {
    activeItemsRef.current.delete(type);
    setState(s => {
      const next = new Map(s.activeItems);
      next.delete(type);
      return { ...s, activeItems: next };
    });
  }, []);

  const clearItems = useCallback(() => {
    activeItemsRef.current.clear();
    setState(s => ({ ...s, activeItems: new Map() }));
  }, []);

  // ── Main render loop ──────────────────────────────────────────────────────

  const renderFrame = useCallback(() => {
    const video   = videoRef.current;
    const canvas  = canvasRef.current;
    const engines = enginesRef.current;

    if (!video || !canvas || !engines || video.readyState < 2) {
      rafIdRef.current = requestAnimationFrame(renderFrame);
      return;
    }

    const { videoWidth: w, videoHeight: h } = video;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width  = w;
      canvas.height = h;
      ctxRef.current = null; // canvas resize invalidates existing context
    }

    // ── Fix 5: cache ctx with willReadFrequently (avoids GPU stall on getImageData) ──
    if (!ctxRef.current) {
      ctxRef.current = canvas.getContext('2d', { willReadFrequently: true });
    }
    const ctx = ctxRef.current;
    if (!ctx) return;

    const now    = performance.now();
    const nowSec = now / 1000;
    const ts     = Math.floor(now);

    // ── Fix 1: hard 30 fps cap — skip frame if fired too soon ────────────
    // requestAnimationFrame fires at display refresh rate (up to 120 Hz).
    // All ML models + WebGL are too heavy for more than 30 fps.
    if (prevFrameTimeRef.current !== null && (now - prevFrameTimeRef.current) < FRAME_MS) {
      rafIdRef.current = requestAnimationFrame(renderFrame);
      return;
    }

    // ── Phase F: frame delta time for pendulum physics ────────────────────
    const dt = prevFrameTimeRef.current !== null
      ? Math.min((now - prevFrameTimeRef.current) / 1000, 0.1)
      : 0.033;
    prevFrameTimeRef.current = now;

    const three = threeRef.current;

    // ── Draw mirrored video frame ─────────────────────────────────────────
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -w, 0, w, h);
    ctx.restore();

    frameCountRef.current++;

    // ── Advance sparkle phase every frame ─────────────────────────────────
    sparklePhaseRef.current += SPARKLE_PHASE_DELTA;

    // ── Quality frame (every 30 frames ≈ 1 s at 30 fps) ──────────────────
    // Triggers GPU→CPU readback; throttled to prevent performance jank.
    const isQualityFrame = frameCountRef.current % 30 === 0;
    let qualityFace: FaceLandmarkerResult | null = null;

    if (isQualityFrame) {
      // Face detection for quality assessment + FPS counter.
      if (faceLoaded.current) {
        qualityFace = detectFace(video, ts);
      }

      // FPS counter.
      const elapsed = (Date.now() - fpsTimerRef.current) / 1000;
      const fps     = Math.round(30 / elapsed);
      fpsTimerRef.current = Date.now();
      setState(s => (s.fps !== fps ? { ...s, fps } : s));

      // ── Estimate dominant light angle ────────────────────────────────────
      // Weighted centroid of bright pixels → EMA smooth to avoid flicker.
      const rawAngle  = estimateLightAngle(canvas);
      const prevAngle = lightAngleRef.current;
      // Circular EMA: find shortest arc before blending.
      let   arcDiff   = rawAngle - prevAngle;
      if (arcDiff >  180) arcDiff -= 360;
      if (arcDiff < -180) arcDiff += 360;
      lightAngleRef.current = prevAngle + arcDiff * LIGHT_ANGLE_EMA_ALPHA;

      // Push updated light direction + canvas size to Three.js renderer.
      if (three) {
        three.resize(w, h);
        three.updateLight(lightAngleRef.current);
      }
    }

    if (activeItemsRef.current.size === 0) {
      // Quality assessment even with no jewelry (so the indicator stays live).
      if (isQualityFrame && snapStateRef.current !== 'done') {
        const lm0    = qualityFace?.faceLandmarks?.[0]              ?? null;
        const rawMtx = qualityFace?.facialTransformationMatrixes?.[0]?.data;
        const mtx    = rawMtx ? new Float32Array(rawMtx) : null;
        setQuality(assessQuality(canvas, lm0, mtx));
      }
      rafIdRef.current = requestAnimationFrame(renderFrame);
      return;
    }

    // ── Landmark detection for the active jewelry set ─────────────────────

    // Face — every frame when earring or necklace is active.
    const needsFace = activeItemsRef.current.has('earring') || activeItemsRef.current.has('necklace');
    let faceResult: FaceLandmarkerResult | null = isQualityFrame ? qualityFace : null;
    if (needsFace && faceLoaded.current && !isQualityFrame) {
      faceResult = detectFace(video, ts);
    }

    // Pose — every frame when necklace is active.
    let poseResult = null;
    if (activeItemsRef.current.has('necklace') && poseLoaded.current) {
      poseResult = detectPose(video, ts);
    }

    // Hand — every frame when ring or bangle is active.
    const needsHand = activeItemsRef.current.has('ring') || activeItemsRef.current.has('bangle');
    let handResult: HandLandmarkerResult | null = null;
    if (needsHand && handLoaded.current) {
      handResult = detectHand(video, ts);
    }

    // ── Segmentation — hoisted; shared by earring + necklace ─────────────
    // Fix 2: throttle to every SEG_THROTTLE frames — hair barely moves
    // frame-to-frame. Cached mask is reused on off-frames.
    const needsSeg = activeItemsRef.current.has('earring') || activeItemsRef.current.has('necklace');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let segResult: any = null;

    if (needsSeg && segIsLoaded.current && frameCountRef.current % SEG_THROTTLE === 0) {
      segResult = segment(video, ts);
      if (segResult?.confidenceMasks?.[1]) {
        cachedHairMask.current = segResult.confidenceMasks[1].getAsFloat32Array();
      } else {
        cachedHairMask.current = null;
      }
    } else if (!needsSeg) {
      cachedHairMask.current = null;
    }

    const hairMaskData = cachedHairMask.current;

    // ── Ensure shared offscreen canvas exists and matches video dimensions ─
    if (
      !offscreenRef.current ||
      offscreenRef.current.width  !== w ||
      offscreenRef.current.height !== h
    ) {
      offscreenRef.current = new OffscreenCanvas(w, h);
    }
    const offCtx = offscreenRef.current.getContext('2d') as OffscreenCanvasRenderingContext2D;

    // ── Render each active jewelry type via shared offscreen ─────────────
    const f = filtersRef.current;

    for (const [type, { asset, img }] of activeItemsRef.current) {
      // Fresh transparent canvas for every item — no cross-contamination.
      offCtx.clearRect(0, 0, w, h);

      // Per-frame render options (same for all types; gemType/metal vary by asset).
      const opts: RenderOptions = {
        lightAngleDeg: lightAngleRef.current,
        sparklePhase:  sparklePhaseRef.current,
        gemType:       (asset.gemType  ?? null) as RenderOptions['gemType'],
        metal:         (asset.metal    ?? null) as RenderOptions['metal'],
      };

      // ── EARRING ─────────────────────────────────────────────────────────
      if (type === 'earring') {
        const lm = faceResult?.faceLandmarks?.[0];
        if (lm) {
          const rawMtx = faceResult?.facialTransformationMatrixes?.[0]?.data;
          const matrix = rawMtx ? new Float32Array(rawMtx) : null;
          const transform = engines.computeEarringTransform(lm, w, h, matrix);

          // Phase A: One-Euro filter on ear anchor positions.
          if (transform.left.visible) {
            transform.left.x = f.earLX.filter(transform.left.x, nowSec);
            transform.left.y = f.earLY.filter(transform.left.y, nowSec);
          }
          if (transform.right.visible) {
            transform.right.x = f.earRX.filter(transform.right.x, nowSec);
            transform.right.y = f.earRY.filter(transform.right.y, nowSec);
          }

          // Phase E: Iris-depth absolute scaling.
          // FaceLandmarker detects iris landmarks 468–477.
          // 469 = left iris left edge, 471 = left iris right edge.
          // Pinhole model: pxPerMM = irisPx / IRIS_MM.
          if (asset.physicalHeightMM && asset.physicalHeightMM > 0 && lm.length > 477) {
            const irisPx = Math.abs(lm[471].x - lm[469].x) * w;
            if (irisPx > 2) { // guard: iris must be detectable
              const pxPerMM  = irisPx / IRIS_MM;
              // Sanity clamp: target scale must be > 10px and < 80% of canvas width.
              const targetPx = asset.physicalHeightMM * pxPerMM;
              if (targetPx > 10 && targetPx < w * 0.8) {
                if (transform.left.visible)  transform.left.scale  = targetPx;
                if (transform.right.visible) transform.right.scale = targetPx;
              }
            }
          }

          // Phase F: add pendulum swing to rotation before draw.
          // Pendulum is driven by horizontal lobe movement each frame.
          if (transform.left.visible) {
            const swing = pendulumL.current.update(transform.left.x, transform.left.y, dt);
            transform.left.rotation = (transform.left.rotation ?? 0) + swing;
          }
          if (transform.right.visible) {
            const swing = pendulumR.current.update(transform.right.x, transform.right.y, dt);
            transform.right.rotation = (transform.right.rotation ?? 0) + swing;
          }

          engines.drawEarring(offCtx as unknown as CanvasRenderingContext2D, img, transform, opts);
          if (hairMaskData) applyHairMask(offCtx, hairMaskData, maskCanvasRef, w, h);

          // Phase G: push to Three.js PBR layer with foreshortening.
          if (three) {
            const aspect = img.width / img.height;
            if (transform.left.visible) {
              const dH   = transform.left.scale;
              const fore = transform.left.foreshortening ?? 1.0;
              const dW   = dH * aspect * fore;
              three.setEarringMesh(
                'earring_left', asset.imageUrl, asset.id,
                asset.metal, asset.gemType,
                transform.left.x, transform.left.y + dH / 2,
                dW, dH, transform.left.rotation, transform.left.alpha ?? 1,
              );
            } else {
              three.removeJewelry('earring_left');
            }
            if (transform.right.visible) {
              const dH   = transform.right.scale;
              const fore = transform.right.foreshortening ?? 1.0;
              const dW   = dH * aspect * fore;
              three.setEarringMesh(
                'earring_right', asset.imageUrl, asset.id,
                asset.metal, asset.gemType,
                transform.right.x, transform.right.y + dH / 2,
                dW, dH, transform.right.rotation, transform.right.alpha ?? 1,
              );
            } else {
              three.removeJewelry('earring_right');
            }
          }
        }
      }

      // ── NECKLACE ─────────────────────────────────────────────────────────
      else if (type === 'necklace') {
        const lm = faceResult?.faceLandmarks?.[0];
        if (lm) {
          const rawPoseLm = poseResult?.landmarks?.[0] ?? null;

          // Phase B: smooth shoulder landmarks in normalised space.
          let poseLm = rawPoseLm;
          if (rawPoseLm && rawPoseLm.length >= 13) {
            poseLm = rawPoseLm.map((lmk, i) => {
              if (i === 11) return { ...lmk, x: f.neckLX.filter(lmk.x, nowSec), y: f.neckLY.filter(lmk.y, nowSec) };
              if (i === 12) return { ...lmk, x: f.neckRX.filter(lmk.x, nowSec), y: f.neckRY.filter(lmk.y, nowSec) };
              return lmk;
            });
          }

          const transform = engines.computeNecklaceTransform(lm, w, h, poseLm);
          engines.drawNecklace(offCtx as unknown as CanvasRenderingContext2D, img, transform, opts);
          if (hairMaskData) applyHairMask(offCtx, hairMaskData, maskCanvasRef, w, h);

          // Phase G: PBD chain simulation → Three.js necklace rendering.
          if (three && transform.visible && transform.points.length >= 2) {
            const pts    = transform.points;
            const leftPt = { x: pts[0].x, y: pts[0].y };
            const rightPt = { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y };

            // Initialise PBD solver on first valid frame
            if (!pbdNecklaceInitRef.current) {
              pbdNecklaceRef.current.reset(leftPt, rightPt);
              pbdNecklaceInitRef.current = true;
            }

            // Pin top nodes to shoulder positions every frame
            pbdNecklaceRef.current.pinTopNodes(leftPt, rightPt);

            // Set sternum collider from midpoint + estimated chest size
            const midX  = (leftPt.x + rightPt.x) * 0.5;
            const midY  = (leftPt.y + rightPt.y) * 0.5;
            const chestH = Math.abs(rightPt.x - leftPt.x) * 0.80;
            pbdNecklaceRef.current.setSternumCollider(midX, midY, chestH);

            // Advance physics
            pbdNecklaceRef.current.step(dt);

            // Feed solved positions to Three.js chain renderer
            const positions = pbdNecklaceRef.current.getPositions();
            three.setNecklaceChain(
              positions, asset.imageUrl, asset.id,
              asset.metal, asset.gemType, 1.0,
            );
          } else if (three && !transform.visible) {
            three.removeNecklaceChain();
            pbdNecklaceInitRef.current = false;
          }
        }
      }

      // ── RING ─────────────────────────────────────────────────────────────
      else if (type === 'ring') {
        if (handResult?.landmarks?.length) {
          for (let hi = 0; hi < handResult.landmarks.length; hi++) {
            const hand      = handResult.landmarks[hi];
            const worldHand = handResult.worldLandmarks?.[hi] ?? null;
            const transform = engines.computeRingTransform(hand, w, h, worldHand);

            if (transform.visible) {
              // Phase E: unwrap + filter ring rotation angle.
              const rawRot      = transform.rotation;
              const unwrapped   = unwrapAngle(rawRot, prevRingRotRef.current);
              transform.rotation     = f.ringRot.filter(unwrapped, nowSec);
              prevRingRotRef.current = transform.rotation;

              engines.drawRing(offCtx as unknown as CanvasRenderingContext2D, img, transform, opts);

              // Phase F: Three.js PBR ring (slot indexed by hand index hi).
              if (three) {
                const aspect     = img.width / img.height;
                const effectiveW = transform.width * Math.max(0.20, transform.foreshortening ?? 1.0);
                const drawH      = transform.width / aspect;
                three.setGenericMesh(
                  `ring_${hi}`, asset.imageUrl, asset.id,
                  asset.metal, asset.gemType,
                  transform.x, transform.y, effectiveW, drawH, transform.rotation,
                );
              }
            } else if (three) {
              three.removeJewelry(`ring_${hi}`);
            }
          }
        }
      }

      // ── BANGLE ───────────────────────────────────────────────────────────
      else if (type === 'bangle') {
        if (handResult?.landmarks?.length) {
          for (let bi = 0; bi < handResult.landmarks.length; bi++) {
            const hand      = handResult.landmarks[bi];
            const transform = engines.computeBangleTransform(hand, w, h);

            if (transform.visible) {
              // Phase E: unwrap + filter bangle rotation angle.
              const rawRot      = transform.rotation;
              const unwrapped   = unwrapAngle(rawRot, prevBangleRotRef.current);
              transform.rotation      = f.bangleRot.filter(unwrapped, nowSec);
              prevBangleRotRef.current = transform.rotation;

              engines.drawBangle(offCtx as unknown as CanvasRenderingContext2D, img, transform, opts);

              // Phase F: Three.js PBR bangle.
              if (three) {
                const aspect = img.width / img.height;
                const dW     = transform.width;
                const dH     = dW / aspect;
                three.setGenericMesh(
                  `bangle_${bi}`, asset.imageUrl, asset.id,
                  asset.metal, asset.gemType,
                  transform.x, transform.y, dW, dH, transform.rotation,
                );
              }
            } else if (three) {
              three.removeJewelry(`bangle_${bi}`);
            }
          }
        }
      }

      // Composite this item's offscreen layer onto the main canvas.
      ctx.drawImage(offscreenRef.current!, 0, 0);
    }

    // ── Phase G: prune Three.js slots for removed jewelry types ──────────
    if (three) {
      const activeTypes = new Set(activeItemsRef.current.keys());
      if (!activeTypes.has('earring')) {
        three.removeJewelry('earring_left');
        three.removeJewelry('earring_right');
        pendulumL.current.reset();
        pendulumR.current.reset();
      }
      if (!activeTypes.has('necklace')) {
        three.removeNecklaceChain();
        pbdNecklaceInitRef.current = false;
      }
      // Ring and bangle slots auto-removed inside their branches when invisible.

      // Throttle Three.js bloom: full EffectComposer every BLOOM_THROTTLE frames.
      // Pass dt so gem shader time uniforms animate correctly.
      three.render(ctx, frameCountRef.current % BLOOM_THROTTLE === 0, dt);
    }

    // ── Close segmentation masks to free GPU memory ───────────────────────
    if (segResult?.confidenceMasks) {
      for (const mask of segResult.confidenceMasks) {
        try { mask.close(); } catch { /* ignore */ }
      }
    }

    // ── Phase D: quality assessment (every 30 frames, not during flash) ───
    if (isQualityFrame && snapStateRef.current !== 'done') {
      const lm0    = qualityFace?.faceLandmarks?.[0]              ?? null;
      const rawMtx = qualityFace?.facialTransformationMatrixes?.[0]?.data;
      const mtx    = rawMtx ? new Float32Array(rawMtx) : null;
      setQuality(assessQuality(canvas, lm0, mtx));
    }

    rafIdRef.current = requestAnimationFrame(renderFrame);
  }, [
    detectFace, detectHand, detectPose,
    faceLoaded, handLoaded, poseLoaded,
    videoRef, segment, segIsLoaded,
  ]);

  // ── Camera control ────────────────────────────────────────────────────────

  const startCamera = useCallback(async () => {
    setState(s => ({ ...s, isLoading: true, error: null }));
    try {
      await start('user');
      setState(s => ({ ...s, isActive: true, isLoading: false }));
    } catch {
      setState(s => ({ ...s, isLoading: false, error: 'Camera access denied' }));
    }
  }, [start]);

  const stopCamera = useCallback(() => {
    stop();
    if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    if (countdownTimerRef.current !== null) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    snapStateRef.current = 'idle';
    setSnapUi({ state: 'idle', count: 0 });
    setState(s => ({ ...s, isActive: false, fps: 0 }));
  }, [stop]);

  useEffect(() => {
    if (isReady && state.isActive) {
      rafIdRef.current = requestAnimationFrame(renderFrame);
    }
    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    };
  }, [isReady, state.isActive, renderFrame]);

  // ── Snapshot helpers ──────────────────────────────────────────────────────

  const captureToFile = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const copy = createWatermarkedCanvas(canvas);
    const link = document.createElement('a');
    link.download = 'jojewells-tryon.png';
    link.href     = copy.toDataURL('image/png');
    link.click();
  }, []);

  const downloadSnapshot = useCallback(() => captureToFile(), [captureToFile]);

  const shareSnapshot = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const copy = createWatermarkedCanvas(canvas);
    copy.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], 'jojewells-tryon.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My JoJewells Try-On' });
      } else {
        const url = URL.createObjectURL(blob);
        const a   = document.createElement('a');
        a.href     = url;
        a.download = 'jojewells-tryon.png';
        a.click();
        URL.revokeObjectURL(url);
      }
    }, 'image/png');
  }, []);

  // ── Phase D: 3-2-1 countdown + auto-capture ──────────────────────────────

  const startCountdown = useCallback(() => {
    if (!state.isActive)                   return;
    if (snapStateRef.current !== 'idle')   return;

    snapStateRef.current = 'countdown';
    setSnapUi({ state: 'countdown', count: 3 });

    let remaining = 3;

    const tick = () => {
      remaining -= 1;

      if (remaining <= 0) {
        snapStateRef.current = 'done';
        setSnapUi({ state: 'done', count: 0 });
        captureToFile();

        // Auto-reset to idle after the flash animation completes.
        countdownTimerRef.current = setTimeout(() => {
          snapStateRef.current = 'idle';
          setSnapUi({ state: 'idle', count: 0 });
        }, 2500);
      } else {
        setSnapUi({ state: 'countdown', count: remaining });
        countdownTimerRef.current = setTimeout(tick, 1000);
      }
    };

    countdownTimerRef.current = setTimeout(tick, 1000);
  }, [state.isActive, captureToFile]);

  useEffect(() => {
    if (camError) setState(s => ({ ...s, error: camError }));
  }, [camError]);

  void dimensions;

  return {
    ...state,
    videoRef,
    canvasRef,
    startCamera,
    stopCamera,
    setItem,
    removeItem,
    clearItems,
    downloadSnapshot,
    shareSnapshot,
    quality,
    snapState:     snapUi.state,
    countdown:     snapUi.count,
    startCountdown,
  };
}
