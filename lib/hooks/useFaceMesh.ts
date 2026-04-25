'use client';
// lib/hooks/useFaceMesh.ts
// MediaPipe FaceLandmarker (Tasks Vision API) — 478-point face mesh
// Loads the model lazily in the browser; safe to call in useEffect.

import { useEffect, useRef, useCallback } from 'react';
import type { FaceLandmarker, FaceLandmarkerResult } from '@mediapipe/tasks-vision';

export interface UseFaceMeshReturn {
  detect: (video: HTMLVideoElement, timestampMs: number) => FaceLandmarkerResult | null;
  isLoaded: React.MutableRefObject<boolean>;
}

export function useFaceMesh(): UseFaceMeshReturn {
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const isLoaded = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');

        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        const landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU',
          },
          outputFaceBlendshapes: false,
          outputFacialTransformationMatrixes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });

        if (!cancelled) {
          landmarkerRef.current = landmarker;
          isLoaded.current = true;
        } else {
          landmarker.close();
        }
      } catch (err) {
        console.warn('[useFaceMesh] Failed to load FaceLandmarker:', err);
      }
    }

    init();
    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
      isLoaded.current = false;
    };
  }, []);

  const detect = useCallback(
    (video: HTMLVideoElement, timestampMs: number): FaceLandmarkerResult | null => {
      if (!landmarkerRef.current || !isLoaded.current) return null;
      try {
        return landmarkerRef.current.detectForVideo(video, timestampMs);
      } catch {
        return null;
      }
    },
    []
  );

  return { detect, isLoaded };
}
