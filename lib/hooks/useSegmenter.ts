'use client';
// lib/hooks/useSegmenter.ts
// MediaPipe ImageSegmenter — selfie_multiclass_256x256 for hair occlusion.
// Hair confidence = confidenceMasks[1] (Float32Array, 256×256).

import { useCallback, useEffect, useRef } from 'react';

export function useSegmenter() {
  const segRef = useRef<any>(null);
  const isLoadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { ImageSegmenter, FilesetResolver } = await import('@mediapipe/tasks-vision');
        const fileset = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );
        const seg = await ImageSegmenter.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        });
        if (!cancelled) {
          segRef.current = seg;
          isLoadedRef.current = true;
        }
      } catch (err) {
        console.warn('[useSegmenter] Failed to load:', err);
      }
    }
    load();
    return () => {
      cancelled = true;
      try { segRef.current?.close(); } catch {}
    };
  }, []);

  const segment = useCallback((video: HTMLVideoElement, timestampMs: number) => {
    if (!segRef.current || !isLoadedRef.current) return null;
    try {
      return segRef.current.segmentForVideo(video, timestampMs) ?? null;
    } catch {
      return null;
    }
  }, []);

  return { segment, isLoaded: isLoadedRef };
}
