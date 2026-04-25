'use client';
// components/tryon/TryOnCamera.tsx
// Camera feed + overlay canvas.
// Phase D additions: quality indicator bar, 3-2-1 countdown ring, capture flash.

import styles from '@/styles/tryon/tryon.module.css';
import type { QualityResult, SnapState } from '@/lib/hooks/useTryOn';

// SVG circle circumference for r=45: 2π × 45 ≈ 283
const CIRCUMFERENCE = 2 * Math.PI * 45;

interface Props {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  isActive: boolean;
  isLoading: boolean;
  error: string | null;
  fps: number;
  onStart: () => void;
  // Phase D
  quality: QualityResult | null;
  snapState: SnapState;
  countdown: number;
}

export default function TryOnCamera({
  videoRef,
  canvasRef,
  isActive,
  isLoading,
  error,
  fps,
  onStart,
  quality,
  snapState,
  countdown,
}: Props) {
  // Quality bar colour
  const qColor =
    !quality             ? '#888' :
    quality.overall >= 80 ? '#4ade80' :  // green
    quality.overall >= 60 ? '#C5A059' :  // gold
    quality.overall >= 40 ? '#f97316' :  // orange
                            '#ef4444';   // red

  const qLabel =
    !quality             ? 'Assessing…' :
    quality.grade === 'excellent' ? 'Excellent shot' :
    quality.grade === 'good'      ? 'Good' :
    quality.grade === 'fair'      ? 'Fair' :
                                    'Poor';

  // SVG countdown ring: full circle when count=3, draining to 0 over 3 s
  // dashoffset grows from 0 → CIRCUMFERENCE as countdown ticks 3→0
  const ringOffset = snapState === 'countdown'
    ? CIRCUMFERENCE * (3 - countdown) / 3
    : 0;

  return (
    <div className={styles.cameraWrapper}>
      {/* Hidden video element */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video ref={videoRef} autoPlay playsInline muted className={styles.hiddenVideo} />

      {/* Canvas overlay */}
      <canvas ref={canvasRef} className={styles.overlayCanvas} />

      {/* ── Start screen ────────────────────────────────────────────────────── */}
      {!isActive && !isLoading && !error && (
        <div className={styles.startScreen}>
          <div className={styles.startIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </div>
          <p className={styles.startLabel}>Allow camera to start try-on</p>
          <button className={styles.startBtn} onClick={onStart}>Start Try-On</button>
        </div>
      )}

      {/* ── Loading ──────────────────────────────────────────────────────────── */}
      {isLoading && (
        <div className={styles.loadingOverlay}>
          <div className={styles.spinner} />
          <p>Loading AI model…</p>
        </div>
      )}

      {/* ── Error ────────────────────────────────────────────────────────────── */}
      {error && (
        <div className={styles.errorOverlay}>
          <p>{error}</p>
          <button className={styles.startBtn} onClick={onStart}>Retry</button>
        </div>
      )}

      {/* ── FPS badge ────────────────────────────────────────────────────────── */}
      {isActive && fps > 0 && (
        <div className={styles.fpsBadge}>{fps} fps</div>
      )}

      {/* ── Phase D: Quality indicator ───────────────────────────────────────── */}
      {isActive && snapState === 'idle' && (
        <div className={styles.qualityBar}>
          <div className={styles.qualityDot} style={{ background: qColor }} />
          <span className={styles.qualityLabel}>{qLabel}</span>
          {quality && quality.warnings.length > 0 && (
            <span className={styles.qualityHint}>{quality.warnings[0]}</span>
          )}
          <div className={styles.qualityTrack}>
            <div
              className={styles.qualityFill}
              style={{
                width: `${quality?.overall ?? 0}%`,
                background: qColor,
              }}
            />
          </div>
        </div>
      )}

      {/* ── Phase D: Countdown overlay ───────────────────────────────────────── */}
      {isActive && snapState === 'countdown' && (
        <div className={styles.countdownOverlay}>
          <div className={styles.countdownRing}>
            {/* Animated SVG ring draining clockwise */}
            <svg
              className={styles.countdownSvg}
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              {/* Track */}
              <circle
                className={styles.countdownTrack}
                cx="50" cy="50" r="45"
              />
              {/* Progress arc */}
              <circle
                className={styles.countdownProgress}
                cx="50" cy="50" r="45"
                style={{ strokeDashoffset: ringOffset }}
              />
            </svg>
            <span className={styles.countdownNumber} aria-live="assertive">
              {countdown}
            </span>
          </div>
          <p className={styles.countdownHint}>Hold still…</p>
        </div>
      )}

      {/* ── Phase D: Capture flash ───────────────────────────────────────────── */}
      {isActive && snapState === 'done' && (
        <div className={styles.captureFlash} aria-hidden="true" />
      )}
    </div>
  );
}
