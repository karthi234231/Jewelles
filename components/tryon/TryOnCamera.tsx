'use client';
// components/tryon/TryOnCamera.tsx
// Camera feed + overlay canvas side-by-side or stacked.

import styles from '@/styles/tryon/tryon.module.css';

interface Props {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  isActive: boolean;
  isLoading: boolean;
  error: string | null;
  fps: number;
  onStart: () => void;
}

export default function TryOnCamera({
  videoRef,
  canvasRef,
  isActive,
  isLoading,
  error,
  fps,
  onStart,
}: Props) {
  return (
    <div className={styles.cameraWrapper}>
      {/* Hidden video element — provides frames to canvas */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={styles.hiddenVideo}
      />

      {/* Canvas with overlay */}
      <canvas ref={canvasRef} className={styles.overlayCanvas} />

      {/* Start screen */}
      {!isActive && !isLoading && !error && (
        <div className={styles.startScreen}>
          <div className={styles.startIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </div>
          <p className={styles.startLabel}>Allow camera to start try-on</p>
          <button className={styles.startBtn} onClick={onStart}>
            Start Try-On
          </button>
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className={styles.loadingOverlay}>
          <div className={styles.spinner} />
          <p>Loading AI model…</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className={styles.errorOverlay}>
          <p>{error}</p>
          <button className={styles.startBtn} onClick={onStart}>
            Retry
          </button>
        </div>
      )}

      {/* FPS badge */}
      {isActive && fps > 0 && (
        <div className={styles.fpsBadge}>{fps} fps</div>
      )}
    </div>
  );
}
