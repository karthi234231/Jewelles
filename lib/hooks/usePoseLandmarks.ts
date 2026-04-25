'use client';
// lib/hooks/usePoseLandmarks.ts
// MediaPipe PoseLandmarker (lite model) — 33 body landmarks.
// Used for necklace try-on: landmark 11 (left shoulder) + 12 (right shoulder)
// give the actual collarbone endpoints instead of guessing from face height.

import { useEffect, useRef, useCallback } from 'react';
import type { PoseLandmarker, PoseLandmarkerResult } from '@mediapipe/tasks-vision';

export interface UsePoseLandmarksReturn {
  detect: (video: HTMLVideoElement, timestampMs: number) => PoseLandmarkerResult | null;
  isLoaded: React.MutableRefObject<boolean>;
}

export function usePoseLandmarks(): UsePoseLandmarksReturn {
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const isLoaded = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const { PoseLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');

        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            // Lite model (~3 MB) — good balance of speed and shoulder accuracy
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (!cancelled) {
          landmarkerRef.current = landmarker;
          isLoaded.current = true;
        } else {
          landmarker.close();
        }
      } catch (err) {
        console.warn('[usePoseLandmarks] Failed to load PoseLandmarker:', err);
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
    (video: HTMLVideoElement, timestampMs: number): PoseLandmarkerResult | null => {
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
