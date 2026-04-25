'use client';
// lib/hooks/useTryOn.ts
// Main orchestration hook — ties camera, FaceMesh, HandLandmarks, engines,
// and renderer together into a single requestAnimationFrame loop.
// Supports multi-item stacking: multiple jewelry types active simultaneously.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { TryOnAsset, TryOnState, JewelryType } from '@/lib/tryon/types';
import type { FaceLandmarkerResult, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { useFaceMesh } from './useFaceMesh';
import { useHandLandmarks } from './useHandLandmarks';
import { usePoseLandmarks } from './usePoseLandmarks';
import { useCamera } from './useCamera';
import { useSegmenter } from './useSegmenter';
import { useOneEuroFilter } from './useOneEuroFilter';
import { assessQuality } from '@/lib/tryon/snapshotQuality';
import type { QualityResult } from '@/lib/tryon/snapshotQuality';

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
  // ── Phase D: snapshot quality gate ───────────────────────────────────────
  /** Most recent quality assessment — null before first assessment. */
  quality: QualityResult | null;
  /** Countdown UI state: idle = normal, countdown = 3-2-1, done = flash. */
  snapState: SnapState;
  /** Remaining seconds (3/2/1) during countdown phase, 0 otherwise. */
  countdown: number;
  /**
   * Start a 3-2-1 countdown.  At zero the current frame is watermarked and
   * downloaded automatically.  Resets to 'idle' after a short flash.
   */
  startCountdown: () => void;
}

// ─── Hair mask helper (module-level) ──────────────────────────────────────────

function applyHairMask(
  ctx: OffscreenCanvasRenderingContext2D,
  maskData: Float32Array,
  maskCanvasRef: MutableRefObject<OffscreenCanvas | null>,
  canvasW: number,
  canvasH: number,
) {
  const MASK_W = 256, MASK_H = 256;
  if (!maskCanvasRef.current) maskCanvasRef.current = new OffscreenCanvas(MASK_W, MASK_H);
  const maskCtx = maskCanvasRef.current.getContext('2d')!;
  const imgData = maskCtx.createImageData(MASK_W, MASK_H);
  const pixels = imgData.data;
  for (let row = 0; row < MASK_H; row++) {
    for (let col = 0; col < MASK_W; col++) {
      const srcIdx = row * MASK_W + col;
      const mirroredCol = MASK_W - 1 - col;
      const dstIdx = (row * MASK_W + mirroredCol) * 4;
      pixels[dstIdx + 3] = Math.min(255, maskData[srcIdx] * 255 * 2.5);
    }
  }
  maskCtx.putImageData(imgData, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(maskCanvasRef.current, 0, 0, canvasW, canvasH);
  ctx.globalCompositeOperation = 'source-over';
}

// ─── Watermark helper ─────────────────────────────────────────────────────────

function createWatermarkedCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const copyCtx = copy.getContext('2d')!;
  copyCtx.drawImage(source, 0, 0);
  const size = Math.max(14, Math.round(source.width * 0.028));
  copyCtx.font = `600 ${size}px serif`;
  copyCtx.textAlign = 'right';
  copyCtx.textBaseline = 'bottom';
  copyCtx.shadowColor = 'rgba(0,0,0,0.6)';
  copyCtx.shadowBlur = 6;
  copyCtx.fillStyle = 'rgba(197, 160, 89, 0.92)';
  copyCtx.fillText('✦ JoJewells', source.width - 16, source.height - 16);
  return copy;
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTryOn(): UseTryOnReturn {
  const { videoRef, isReady, error: camError, start, stop, dimensions } = useCamera();
  const { detect: detectFace, isLoaded: faceLoaded } = useFaceMesh();
  const { detect: detectHand, isLoaded: handLoaded } = useHandLandmarks();
  const { detect: detectPose, isLoaded: poseLoaded } = usePoseLandmarks();
  const { segment, isLoaded: segIsLoaded } = useSegmenter();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafIdRef = useRef<number | null>(null);
  const enginesRef = useRef<Engines | null>(null);
  const frameCountRef = useRef(0);
  const fpsTimerRef = useRef(Date.now());
  const offscreenRef = useRef<OffscreenCanvas | null>(null);
  const maskCanvasRef = useRef<OffscreenCanvas | null>(null);

  // ── Phase A advanced: One-Euro filters for earring anchor smoothing ─────────
  const earLX = useOneEuroFilter(1.0, 0.007);
  const earLY = useOneEuroFilter(1.0, 0.007);
  const earRX = useOneEuroFilter(1.0, 0.007);
  const earRY = useOneEuroFilter(1.0, 0.007);

  // ── Phase B advanced: One-Euro filters for necklace shoulder smoothing ──────
  const neckLX = useOneEuroFilter(0.8, 0.005);
  const neckLY = useOneEuroFilter(0.8, 0.005);
  const neckRX = useOneEuroFilter(0.8, 0.005);
  const neckRY = useOneEuroFilter(0.8, 0.005);

  // Bundle filter handles in a ref — avoids including them in useCallback deps
  const filtersRef = useRef({ earLX, earLY, earRX, earRY, neckLX, neckLY, neckRX, neckRY });
  filtersRef.current = { earLX, earLY, earRX, earRY, neckLX, neckLY, neckRX, neckRY };

  // ── Phase D: snapshot quality gate ──────────────────────────────────────────
  const snapStateRef = useRef<SnapState>('idle');
  const countdownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [quality, setQuality] = useState<QualityResult | null>(null);
  const [snapUi, setSnapUi] = useState<{ state: SnapState; count: number }>({
    state: 'idle',
    count: 0,
  });

  // Multi-item: ref holds assets + loaded images; state holds just assets for UI
  const activeItemsRef = useRef<Map<JewelryType, { asset: TryOnAsset; img: ImageBitmap }>>(new Map());

  const [state, setState] = useState<TryOnState>({
    isActive: false,
    isLoading: false,
    activeItems: new Map<JewelryType, TryOnAsset>(),
    error: null,
    fps: 0,
  });

  // Lazy-load engines (avoids SSR import issues)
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

  // Cleanup countdown timer on unmount
  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) clearTimeout(countdownTimerRef.current);
    };
  }, []);

  const setItem = useCallback(async (asset: TryOnAsset) => {
    const existing = activeItemsRef.current.get(asset.type);
    if (existing && existing.asset.id === asset.id) {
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
        img.onload = () => resolve();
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

  const renderFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const engines = enginesRef.current;

    if (!video || !canvas || !engines || video.readyState < 2) {
      rafIdRef.current = requestAnimationFrame(renderFrame);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { videoWidth: w, videoHeight: h } = video;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const now = performance.now();
    const nowSec = now / 1000;

    // Draw mirrored video frame
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -w, 0, w, h);
    ctx.restore();

    frameCountRef.current++;

    // ── Quality frame: face detection for quality + FPS update ────────────────
    // Runs every 30 frames (~1 s at 30 fps).  Face detected here even for
    // ring-only sessions so the quality indicator always has centering data.
    const isQualityFrame = frameCountRef.current % 30 === 0;
    let qualityFace: FaceLandmarkerResult | null = null;

    if (isQualityFrame) {
      if (faceLoaded.current) {
        qualityFace = detectFace(video, Math.floor(now));
      }
      // FPS counter
      const elapsed = (Date.now() - fpsTimerRef.current) / 1000;
      const fps = Math.round(30 / elapsed);
      fpsTimerRef.current = Date.now();
      setState(s => (s.fps !== fps ? { ...s, fps } : s));
    }

    if (activeItemsRef.current.size > 0) {
      const ts = Math.floor(now);

      // Detect face every frame for face-based jewelry types
      const needsFace = activeItemsRef.current.has('earring') || activeItemsRef.current.has('necklace');
      let faceResult: FaceLandmarkerResult | null = isQualityFrame ? qualityFace : null;
      if (needsFace && faceLoaded.current && !isQualityFrame) {
        // Not a quality frame — detect normally
        faceResult = detectFace(video, ts);
      } else if (needsFace && isQualityFrame) {
        // Already detected above — reuse qualityFace
        faceResult = qualityFace;
      }

      // Detect pose for necklace shoulder landmarks
      let poseResult = null;
      if (activeItemsRef.current.has('necklace') && poseLoaded.current) {
        poseResult = detectPose(video, ts);
      }

      // Detect hand for ring / bangle
      const needsHand = activeItemsRef.current.has('ring') || activeItemsRef.current.has('bangle');
      let handResult: HandLandmarkerResult | null = null;
      if (needsHand && handLoaded.current) {
        handResult = detectHand(video, ts);
      }

      for (const [type, { asset: _asset, img }] of activeItemsRef.current) {
        if (type === 'earring') {
          const lm = faceResult?.faceLandmarks?.[0];
          if (lm) {
            const rawMatrix = faceResult?.facialTransformationMatrixes?.[0]?.data;
            const matrix = rawMatrix ? new Float32Array(rawMatrix) : null;
            const transform = engines.computeEarringTransform(lm, w, h, matrix);

            // Phase A: One-Euro filter smoothing
            const f = filtersRef.current;
            if (transform.left.visible) {
              transform.left.x = f.earLX.filter(transform.left.x, nowSec);
              transform.left.y = f.earLY.filter(transform.left.y, nowSec);
            }
            if (transform.right.visible) {
              transform.right.x = f.earRX.filter(transform.right.x, nowSec);
              transform.right.y = f.earRY.filter(transform.right.y, nowSec);
            }

            // Draw on offscreen canvas then apply hair occlusion mask
            if (!offscreenRef.current || offscreenRef.current.width !== w || offscreenRef.current.height !== h) {
              offscreenRef.current = new OffscreenCanvas(w, h);
            }
            const offCtx = offscreenRef.current.getContext('2d') as OffscreenCanvasRenderingContext2D;
            offCtx.clearRect(0, 0, w, h);
            engines.drawEarring(offCtx as unknown as CanvasRenderingContext2D, img, transform);

            if (segIsLoaded.current) {
              const segResult = segment(video, ts);
              if (segResult?.confidenceMasks?.[1]) {
                const maskData = segResult.confidenceMasks[1].getAsFloat32Array();
                applyHairMask(offCtx, maskData, maskCanvasRef, w, h);
                for (const mask of segResult.confidenceMasks) {
                  try { mask.close(); } catch {}
                }
              }
            }
            ctx.drawImage(offscreenRef.current, 0, 0);
          }
        } else if (type === 'necklace') {
          const lm = faceResult?.faceLandmarks?.[0];
          if (lm) {
            const rawPoseLm = poseResult?.landmarks?.[0] ?? null;

            // Phase B: smooth shoulder landmarks in normalised space
            let poseLm = rawPoseLm;
            if (rawPoseLm && rawPoseLm.length >= 13) {
              const f = filtersRef.current;
              poseLm = rawPoseLm.map((landmark, i) => {
                if (i === 11) return { ...landmark, x: f.neckLX.filter(landmark.x, nowSec), y: f.neckLY.filter(landmark.y, nowSec) };
                if (i === 12) return { ...landmark, x: f.neckRX.filter(landmark.x, nowSec), y: f.neckRY.filter(landmark.y, nowSec) };
                return landmark;
              });
            }

            const transform = engines.computeNecklaceTransform(lm, w, h, poseLm);
            engines.drawNecklace(ctx, img, transform);
          }
        } else if (type === 'ring') {
          // Phase C: pass world landmarks for metric sizing + foreshortening
          if (handResult?.landmarks?.length) {
            for (let hi = 0; hi < handResult.landmarks.length; hi++) {
              const hand      = handResult.landmarks[hi];
              const worldHand = handResult.worldLandmarks?.[hi] ?? null;
              const transform = engines.computeRingTransform(hand, w, h, worldHand);
              if (transform.visible) engines.drawRing(ctx, img, transform);
            }
          }
        } else if (type === 'bangle') {
          if (handResult?.landmarks?.length) {
            for (const hand of handResult.landmarks) {
              const transform = engines.computeBangleTransform(hand, w, h);
              if (transform.visible) engines.drawBangle(ctx, img, transform);
            }
          }
        }
      }
    }

    // ── Phase D: quality assessment (every 30 frames, during idle/countdown) ──
    // getImageData triggers a GPU→CPU readback; throttled to prevent jank.
    if (isQualityFrame && snapStateRef.current !== 'done') {
      const lm0 = qualityFace?.faceLandmarks?.[0] ?? null;
      const rawMtx = qualityFace?.facialTransformationMatrixes?.[0]?.data;
      const mtx = rawMtx ? new Float32Array(rawMtx) : null;
      const q = assessQuality(canvas, lm0, mtx);
      setQuality(q);
    }

    rafIdRef.current = requestAnimationFrame(renderFrame);
  }, [detectFace, detectHand, detectPose, faceLoaded, handLoaded, poseLoaded, videoRef, segment, segIsLoaded]);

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

  // ── Snapshot helpers ───────────────────────────────────────────────────────

  const captureToFile = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const copy = createWatermarkedCanvas(canvas);
    const link = document.createElement('a');
    link.download = 'jojewells-tryon.png';
    link.href = copy.toDataURL('image/png');
    link.click();
  }, []);

  const downloadSnapshot = useCallback(() => {
    captureToFile();
  }, [captureToFile]);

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
        const a = document.createElement('a');
        a.href = url;
        a.download = 'jojewells-tryon.png';
        a.click();
        URL.revokeObjectURL(url);
      }
    }, 'image/png');
  }, []);

  // ── Phase D: 3-2-1 countdown + auto-capture ───────────────────────────────

  const startCountdown = useCallback(() => {
    if (!state.isActive) return;
    if (snapStateRef.current !== 'idle') return;

    snapStateRef.current = 'countdown';
    setSnapUi({ state: 'countdown', count: 3 });

    let remaining = 3;

    const tick = () => {
      remaining -= 1;

      if (remaining <= 0) {
        // ── Capture ──────────────────────────────────────────────────────────
        snapStateRef.current = 'done';
        setSnapUi({ state: 'done', count: 0 });
        captureToFile();

        // Auto-reset after flash animation completes (2.5 s)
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
    snapState: snapUi.state,
    countdown: snapUi.count,
    startCountdown,
  };
}
