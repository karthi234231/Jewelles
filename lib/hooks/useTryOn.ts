'use client';
// lib/hooks/useTryOn.ts
// Main orchestration hook — ties camera, FaceMesh, HandLandmarks, engines,
// and renderer together into a single requestVideoFrameCallback loop.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { TryOnAsset, TryOnState, JewelryType } from '@/lib/tryon/types';
import { useFaceMesh } from './useFaceMesh';
import { useHandLandmarks } from './useHandLandmarks';
import { useCamera } from './useCamera';
import { useSegmenter } from './useSegmenter';

type Engines = typeof import('@/lib/tryon/earringEngine') &
  typeof import('@/lib/tryon/ringEngine') &
  typeof import('@/lib/tryon/necklaceEngine') &
  typeof import('@/lib/tryon/renderer');

export interface UseTryOnReturn extends TryOnState {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  setAsset: (asset: TryOnAsset | null) => void;
  setMode: (type: JewelryType | null) => void;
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
  const { segment, isLoaded: segIsLoaded } = useSegmenter();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafIdRef = useRef<number | null>(null);
  const enginesRef = useRef<Engines | null>(null);
  const jewelryImgRef = useRef<ImageBitmap | null>(null);
  const assetRef = useRef<TryOnAsset | null>(null);
  const modeTypeRef = useRef<JewelryType | null>(null);
  const frameCountRef = useRef(0);
  const fpsTimerRef = useRef(Date.now());
  const offscreenRef = useRef<OffscreenCanvas | null>(null);
  const maskCanvasRef = useRef<OffscreenCanvas | null>(null);

  const [state, setState] = useState<TryOnState>({
    isActive: false,
    isLoading: false,
    mode: { type: null, asset: null },
    error: null,
    fps: 0,
  });

  // Lazy-load engines (avoids SSR import issues)
  useEffect(() => {
    async function loadEngines() {
      const [e, ri, n, r] = await Promise.all([
        import('@/lib/tryon/earringEngine'),
        import('@/lib/tryon/ringEngine'),
        import('@/lib/tryon/necklaceEngine'),
        import('@/lib/tryon/renderer'),
      ]);
      enginesRef.current = { ...e, ...ri, ...n, ...r } as Engines;
    }
    loadEngines();
  }, []);

  const setAsset = useCallback(async (asset: TryOnAsset | null) => {
    assetRef.current = asset;
    jewelryImgRef.current = null;

    if (!asset) {
      setState(s => ({ ...s, mode: { type: s.mode.type, asset: null } }));
      return;
    }

    setState(s => ({ ...s, isLoading: true, mode: { type: asset.type, asset } }));
    try {
      // Use HTMLImageElement — createImageBitmap(blob) has poor SVG support cross-browser
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(`Failed to load: ${asset.imageUrl}`));
        img.src = asset.imageUrl;
      });
      jewelryImgRef.current = await createImageBitmap(img);
      setState(s => ({ ...s, isLoading: false }));
    } catch (err) {
      console.error('[useTryOn] Failed to load jewelry image:', err);
      setState(s => ({ ...s, isLoading: false, error: 'Failed to load jewelry image' }));
    }
  }, []);

  const setMode = useCallback((type: JewelryType | null) => {
    modeTypeRef.current = type;
    setState(s => ({ ...s, mode: { ...s.mode, type } }));
  }, []);

  const renderFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const engines = enginesRef.current;
    const jewelry = jewelryImgRef.current;
    const mode = modeTypeRef.current;
    const asset = assetRef.current;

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

    if (jewelry && asset && mode) {
      const ts = Math.floor(now);

      if (mode === 'earring' && faceLoaded.current) {
        const result = detectFace(video, ts);
        const lm = result?.faceLandmarks?.[0];
        if (lm) {
          const transform = engines.computeEarringTransform(lm, w, h);

          // Draw earrings on an offscreen canvas so we can apply hair mask
          if (!offscreenRef.current || offscreenRef.current.width !== w || offscreenRef.current.height !== h) {
            offscreenRef.current = new OffscreenCanvas(w, h);
          }
          const offCtx = offscreenRef.current.getContext('2d') as OffscreenCanvasRenderingContext2D;
          offCtx.clearRect(0, 0, w, h);
          engines.drawEarring(offCtx as unknown as CanvasRenderingContext2D, jewelry, transform);

          // Apply hair occlusion mask if segmenter is ready
          if (segIsLoaded.current) {
            const segResult = segment(video, ts);
            if (segResult?.confidenceMasks?.[1]) {
              const hairMask = segResult.confidenceMasks[1];
              const maskData = hairMask.getAsFloat32Array();
              applyHairMask(offCtx, maskData, maskCanvasRef, w, h);
              // Free all confidence masks to release GPU memory
              for (const mask of segResult.confidenceMasks) {
                try { mask.close(); } catch {}
              }
            }
          }

          // Composite earring layer onto main canvas
          ctx.drawImage(offscreenRef.current, 0, 0);
        }
      } else if (mode === 'necklace' && faceLoaded.current) {
        const result = detectFace(video, ts);
        const lm = result?.faceLandmarks?.[0];
        if (lm) {
          const transform = engines.computeNecklaceTransform(lm, w, h);
          engines.drawNecklace(ctx, jewelry, transform);
        }
      }

      if (mode === 'ring' && handLoaded.current) {
        const result = detectHand(video, ts);
        const hands = result?.landmarks;
        if (hands?.length) {
          for (const hand of hands) {
            const transform = engines.computeRingTransform(hand, w, h);
            if (transform.visible) {
              engines.drawRing(ctx, jewelry, transform);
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
  }, [detectFace, detectHand, faceLoaded, handLoaded, videoRef, segment, segIsLoaded]);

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
    setAsset,
    setMode,
    downloadSnapshot,
    shareSnapshot,
  };
}
