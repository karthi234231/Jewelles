'use client';
// lib/hooks/useHandLandmarks.ts
// MediaPipe HandLandmarker (Tasks Vision API) — 21 3D landmarks per hand
// Used for ring try-on: ring finger MCP (13) and PIP (14).

import { useEffect, useRef, useCallback } from 'react';
import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';

export interface UseHandLandmarksReturn {
  detect: (video: HTMLVideoElement, timestampMs: number) => HandLandmarkerResult | null;
  isLoaded: React.MutableRefObject<boolean>;
}

export function useHandLandmarks(): UseHandLandmarksReturn {
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const isLoaded = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const { HandLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');

        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
        });

        if (!cancelled) {
          landmarkerRef.current = landmarker;
          isLoaded.current = true;
        } else {
          landmarker.close();
        }
      } catch (err) {
        console.warn('[useHandLandmarks] Failed to load HandLandmarker:', err);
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
    (video: HTMLVideoElement, timestampMs: number): HandLandmarkerResult | null => {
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
