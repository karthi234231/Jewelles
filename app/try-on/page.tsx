'use client';
// app/try-on/page.tsx
// AI Virtual Try-On page — camera + overlay + jewelry selector

import { useCallback } from 'react';
import type { TryOnAsset } from '@/lib/tryon/types';
import { useTryOn } from '@/lib/hooks/useTryOn';
import TryOnCamera from '@/components/tryon/TryOnCamera';
import TryOnSelector from '@/components/tryon/TryOnSelector';
import TryOnControls from '@/components/tryon/TryOnControls';
import styles from '@/styles/tryon/tryon.module.css';

export default function TryOnPage() {
  const {
    videoRef,
    canvasRef,
    isActive,
    isLoading,
    error,
    fps,
    mode,
    startCamera,
    stopCamera,
    setAsset,
    setMode,
    downloadSnapshot,
    shareSnapshot,
  } = useTryOn();

  const handleSelectAsset = useCallback(
    (asset: TryOnAsset) => {
      setMode(asset.type);
      setAsset(asset);
      if (!isActive) startCamera();
    },
    [isActive, setAsset, setMode, startCamera]
  );

  return (
    <div className={styles.tryonPage}>
      {/* Header */}
      <header className={styles.tryonHeader}>
        <h1 className={styles.tryonTitle}>
          Virtual <span>Try-On</span>
        </h1>
        <p className={styles.tryonSubtitle}>See it on you — before you buy</p>
      </header>

      {/* Main content */}
      <main className={styles.tryonContent}>
        {/* Camera feed */}
        <TryOnCamera
          videoRef={videoRef}
          canvasRef={canvasRef}
          isActive={isActive}
          isLoading={isLoading}
          error={error}
          fps={fps}
          onStart={startCamera}
        />

        {/* Jewelry selector */}
        <TryOnSelector
          selectedAsset={mode.asset}
          onSelect={handleSelectAsset}
        />
      </main>

      {/* Controls */}
      <TryOnControls
        isActive={isActive}
        onStop={stopCamera}
        onDownload={downloadSnapshot}
        onShare={shareSnapshot}
        selectedName={mode.asset?.name}
        selectedProductId={mode.asset?.productId}
      />

      {/* Tip */}
      <p className={styles.tryonTip}>
        For best results: good lighting, face camera straight-on, keep hand steady for rings
      </p>
    </div>
  );
}
