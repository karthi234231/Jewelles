'use client';
// app/try-on/page.tsx
// AI Virtual Try-On page — camera + overlay + jewelry selector

import { useCallback } from 'react';
import type { TryOnAsset } from '@/lib/tryon/types';
import { useTryOn } from '@/lib/hooks/useTryOn';
import { useCart } from '@/context/CartContext';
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
    activeItems,
    startCamera,
    stopCamera,
    setItem,
    shareSnapshot,
    quality,
    snapState,
    countdown,
    startCountdown,
  } = useTryOn();

  const { addToCart } = useCart();

  const handleSelectAsset = useCallback(
    (asset: TryOnAsset) => {
      setItem(asset);
      if (!isActive) startCamera();
    },
    [isActive, setItem, startCamera],
  );

  const handleAddToCart = useCallback(() => {
    for (const asset of activeItems.values()) {
      if (asset.productId) {
        addToCart({
          id: asset.productId,
          name: asset.name,
          price: asset.price ?? 0,
          image: asset.imageUrl,
          qty: 1,
        });
      }
    }
  }, [activeItems, addToCart]);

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
        {/* Camera feed with quality indicator + countdown */}
        <TryOnCamera
          videoRef={videoRef}
          canvasRef={canvasRef}
          isActive={isActive}
          isLoading={isLoading}
          error={error}
          fps={fps}
          onStart={startCamera}
          quality={quality}
          snapState={snapState}
          countdown={countdown}
        />

        {/* Jewelry selector */}
        <TryOnSelector
          activeItems={activeItems}
          onSelect={handleSelectAsset}
        />
      </main>

      {/* Controls */}
      <TryOnControls
        isActive={isActive}
        onStop={stopCamera}
        onCapture={startCountdown}
        onShare={shareSnapshot}
        onAddToCart={handleAddToCart}
        activeItems={activeItems}
        snapState={snapState}
      />

      {/* Tip */}
      <p className={styles.tryonTip}>
        For best results: good lighting · face camera straight-on · keep hand steady for rings and bangles
      </p>
    </div>
  );
}
