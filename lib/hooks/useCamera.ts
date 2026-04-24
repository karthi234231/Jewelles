/**
 * useCamera.ts
 *
 * React hook that manages webcam access via the MediaDevices API.
 *
 * Features:
 *   • Requests 1280×720 ideal resolution (browser may negotiate lower).
 *   • Supports front ('user') and rear ('environment') cameras.
 *   • Returns `isReady` only after the HTMLVideoElement fires `loadedmetadata`,
 *     ensuring `videoWidth` / `videoHeight` are available before rendering.
 *   • Cleans up all media tracks on `stop()` or on component unmount.
 *   • SSR-safe: all MediaDevices calls are gated behind `typeof window`.
 *
 * Usage:
 *   const { videoRef, isReady, error, start, stop, dimensions } = useCamera();
 *
 *   useEffect(() => { start(); return () => stop(); }, [start, stop]);
 *
 *   return <video ref={videoRef} playsInline muted />;
 */

'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CameraHandle {
  /** Attach this ref to the <video> element. */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** True once the video stream is flowing and dimensions are known. */
  isReady: boolean;
  /** Non-null if camera access was denied or otherwise failed. */
  error: string | null;
  /** Start (or switch) the camera stream. */
  start: (facingMode?: 'user' | 'environment') => Promise<void>;
  /** Stop all tracks and release the device. */
  stop: () => void;
  /** Live video dimensions in pixels (0×0 before `isReady`). */
  dimensions: { width: number; height: number };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useCamera(): CameraHandle {
  const videoRef   = useRef<HTMLVideoElement>(null);
  const streamRef  = useRef<MediaStream | null>(null);

  const [isReady,    setIsReady]    = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  // ── stop ────────────────────────────────────────────────────────────────────
  const stop = useCallback((): void => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsReady(false);
    setDimensions({ width: 0, height: 0 });
  }, []);

  // ── start ───────────────────────────────────────────────────────────────────
  const start = useCallback(
    async (facingMode: 'user' | 'environment' = 'user'): Promise<void> => {
      // SSR guard
      if (typeof window === 'undefined' || !navigator?.mediaDevices?.getUserMedia) {
        setError('Camera API is not available in this environment.');
        return;
      }

      // Stop any existing stream before opening a new one
      stop();

      setError(null);
      setIsReady(false);

      let stream: MediaStream;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width:  { ideal: 1280 },
            height: { ideal: 720  },
          },
          audio: false,
        });
      } catch (err: unknown) {
        const message = resolveErrorMessage(err);
        setError(message);
        return;
      }

      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        // Component unmounted between the await and here
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      video.srcObject = stream;

      // Wait for dimensions to be available before resolving isReady
      const onLoadedMetadata = (): void => {
        setDimensions({
          width:  video.videoWidth,
          height: video.videoHeight,
        });
        setIsReady(true);
      };

      video.addEventListener('loadedmetadata', onLoadedMetadata, { once: true });

      try {
        await video.play();
      } catch (playErr: unknown) {
        // play() can throw if the element was removed or if autoplay is blocked
        const message = resolveErrorMessage(playErr);
        setError(`Video playback failed: ${message}`);
        stop();
      }
    },
    [stop],
  );

  // ── Cleanup on unmount ──────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return { videoRef, isReady, error, start, stop, dimensions };
}

// ─── Private helpers ──────────────────────────────────────────────────────────

function resolveErrorMessage(err: unknown): string {
  if (err instanceof DOMException) {
    switch (err.name) {
      case 'NotAllowedError':
        return 'Camera permission was denied. Please allow camera access and try again.';
      case 'NotFoundError':
        return 'No camera device was found on this device.';
      case 'NotReadableError':
        return 'The camera is already in use by another application.';
      case 'OverconstrainedError':
        return 'The requested camera constraints could not be satisfied.';
      case 'AbortError':
        return 'Camera access was aborted.';
      default:
        return `Camera error (${err.name}): ${err.message}`;
    }
  }

  if (err instanceof Error) {
    return err.message;
  }

  return 'An unknown camera error occurred.';
}
