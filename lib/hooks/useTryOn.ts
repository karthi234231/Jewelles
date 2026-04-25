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
      const mirroredCol = MASK_W - 1 - col; // mirror X to match flipped canvas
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

  // EMA smoothing for earring anchors (reduces landmark jitter)
  const EMA_ALPHA = 0.35;
  const emaLeft  = useRef({ x: 0, y: 0, init: false });
  const emaRight = useRef({ x: 0, y: 0, init: false });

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

  const setItem = useCallback(async (asset: TryOnAsset) => {
    // Toggle off if same item is already active for that type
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

    // Draw mirrored video frame
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -w, 0, w, h);
    ctx.restore();

    if (activeItemsRef.current.size > 0) {
      const ts = Math.floor(now);

      // Detect face once if any face-based types are active
      const needsFace = activeItemsRef.current.has('earring') || activeItemsRef.current.has('necklace');
      let faceResult: FaceLandmarkerResult | null = null;
      if (needsFace && faceLoaded.current) {
        faceResult = detectFace(video, ts);
      }

      // Detect pose for necklace shoulder landmarks
      let poseResult = null;
      if (activeItemsRef.current.has('necklace') && poseLoaded.current) {
        poseResult = detectPose(video, ts);
      }

      // Detect hand once if any hand-based types are active
      const needsHand = activeItemsRef.current.has('ring') || activeItemsRef.current.has('bangle');
      let handResult: HandLandmarkerResult | null = null;
      if (needsHand && handLoaded.current) {
        handResult = detectHand(video, ts);
      }

      for (const [type, { asset: _asset, img }] of activeItemsRef.current) {
        if (type === 'earring') {
          const lm = faceResult?.faceLandmarks?.[0];
          if (lm) {
            // Extract 4×4 transform matrix for yaw-based alpha
            const rawMatrix = faceResult?.facialTransformationMatrixes?.[0]?.data;
            const matrix = rawMatrix ? new Float32Array(rawMatrix) : null;
            const transform = engines.computeEarringTransform(lm, w, h, matrix);

            // EMA smoothing — eliminates landmark jitter
            if (transform.left.visible) {
              if (!emaLeft.current.init) { emaLeft.current = { x: transform.left.x, y: transform.left.y, init: true }; }
              else {
                emaLeft.current.x = EMA_ALPHA * transform.left.x + (1 - EMA_ALPHA) * emaLeft.current.x;
                emaLeft.current.y = EMA_ALPHA * transform.left.y + (1 - EMA_ALPHA) * emaLeft.current.y;
              }
              transform.left.x = emaLeft.current.x;
              transform.left.y = emaLeft.current.y;
            }
            if (transform.right.visible) {
              if (!emaRight.current.init) { emaRight.current = { x: transform.right.x, y: transform.right.y, init: true }; }
              else {
                emaRight.current.x = EMA_ALPHA * transform.right.x + (1 - EMA_ALPHA) * emaRight.current.x;
                emaRight.current.y = EMA_ALPHA * transform.right.y + (1 - EMA_ALPHA) * emaRight.current.y;
              }
              transform.right.x = emaRight.current.x;
              transform.right.y = emaRight.current.y;
            }

            // Draw earrings on an offscreen canvas so we can apply hair mask
            if (!offscreenRef.current || offscreenRef.current.width !== w || offscreenRef.current.height !== h) {
              offscreenRef.current = new OffscreenCanvas(w, h);
            }
            const offCtx = offscreenRef.current.getContext('2d') as OffscreenCanvasRenderingContext2D;
            offCtx.clearRect(0, 0, w, h);
            engines.drawEarring(offCtx as unknown as CanvasRenderingContext2D, img, transform);

            // Apply hair occlusion mask if segmenter is ready
            if (segIsLoaded.current) {
              const segResult = segment(video, ts);
              if (segResult?.confidenceMasks?.[1]) {
                const hairMask = segResult.confidenceMasks[1];
                const maskData = hairMask.getAsFloat32Array();
                applyHairMask(offCtx, maskData, maskCanvasRef, w, h);
                for (const mask of segResult.confidenceMasks) {
                  try { mask.close(); } catch {}
                }
              }
            }

            // Composite earring layer onto main canvas
            ctx.drawImage(offscreenRef.current, 0, 0);
          }
        } else if (type === 'necklace') {
          const lm = faceResult?.faceLandmarks?.[0];
          if (lm) {
            const poseLm = poseResult?.landmarks?.[0] ?? null;
            const transform = engines.computeNecklaceTransform(lm, w, h, poseLm);
            engines.drawNecklace(ctx, img, transform);
          }
        } else if (type === 'ring') {
          if (handResult?.landmarks?.length) {
            for (const hand of handResult.landmarks) {
              const transform = engines.computeRingTransform(hand, w, h);
              if (transform.visible) {
                engines.drawRing(ctx, img, transform);
              }
            }
          }
        } else if (type === 'bangle') {
          if (handResult?.landmarks?.length) {
            for (const hand of handResult.landmarks) {
              const transform = engines.computeBangleTransform(hand, w, h);
              if (transform.visible) {
                engines.drawBangle(ctx, img, transform);
              }
            }
          }
        }
      }
    }

    // FPS counter (update every 30 frames)
    frameCountRef.current++;
    if (frameCountRef.current % 30 === 0) {
      const elapsed = (Date.now() - fpsTimerRef.current) / 1000;
      const fps = Math.round(30 / elapsed);
      fpsTimerRef.current = Date.now();
      setState(s => (s.fps !== fps ? { ...s, fps } : s));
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
    setState(s => ({ ...s, isActive: false, fps: 0 }));
  }, [stop]);

  // Start/stop render loop when camera becomes ready
  useEffect(() => {
    if (isReady && state.isActive) {
      rafIdRef.current = requestAnimationFrame(renderFrame);
    }
    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    };
  }, [isReady, state.isActive, renderFrame]);

  const downloadSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const copy = createWatermarkedCanvas(canvas);
    const link = document.createElement('a');
    link.download = 'jojewells-tryon.png';
    link.href = copy.toDataURL('image/png');
    link.click();
  }, []);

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

  useEffect(() => {
    if (camError) setState(s => ({ ...s, error: camError }));
  }, [camError]);

  // suppress unused warning for dimensions (kept for potential future use)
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
  };
}
