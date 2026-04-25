'use client';
// components/tryon/TryOnControls.tsx
// Bottom action bar — stop, capture (countdown), share, add-to-cart buttons.
// Phase D: "Save" replaced with "Capture" button that triggers 3-2-1 countdown.

import styles from '@/styles/tryon/tryon.module.css';
import type { TryOnAsset, JewelryType } from '@/lib/tryon/types';
import type { SnapState } from '@/lib/hooks/useTryOn';

interface Props {
  isActive: boolean;
  onStop: () => void;
  onCapture: () => void;  // triggers 3-2-1 countdown → auto-download
  onShare: () => void;
  onAddToCart: () => void;
  activeItems: Map<JewelryType, TryOnAsset>;
  snapState: SnapState;
}

export default function TryOnControls({
  isActive,
  onStop,
  onCapture,
  onShare,
  onAddToCart,
  activeItems,
  snapState,
}: Props) {
  if (!isActive) return null;

  const itemsArray = Array.from(activeItems.values());
  const count = itemsArray.length;
  const hasProductId = itemsArray.some(a => a.productId);
  const firstWithProduct = itemsArray.find(a => a.productId);
  const isBusy = snapState !== 'idle';

  let wearingLabel: string | null = null;
  if (count === 1) wearingLabel = `Wearing: ${itemsArray[0].name}`;
  else if (count > 1) wearingLabel = `Wearing: ${count} items`;

  return (
    <div className={styles.controls}>
      {wearingLabel && <span className={styles.controlsLabel}>{wearingLabel}</span>}

      <div className={styles.controlsBtns}>
        {/* Shop this product */}
        {firstWithProduct && (
          <a
            href={`/product/${firstWithProduct.productId}`}
            className={`${styles.controlBtn} ${styles.controlBtnShop}`}
            aria-label="View product"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
              <line x1="3" y1="6" x2="21" y2="6"/>
              <path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
            Shop This
          </a>
        )}

        {/* Add to cart */}
        {hasProductId && (
          <button
            className={`${styles.controlBtn} ${styles.controlBtnCart}`}
            onClick={onAddToCart}
            aria-label="Add to cart"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="9" cy="21" r="1"/>
              <circle cx="20" cy="21" r="1"/>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
            </svg>
            Add to Cart
          </button>
        )}

        {/* Capture (countdown → download) */}
        <button
          className={`${styles.controlBtn} ${isBusy ? styles.controlBtnBusy : ''}`}
          onClick={onCapture}
          disabled={isBusy}
          aria-label={isBusy ? 'Capturing…' : 'Capture photo (3-2-1 countdown)'}
          title="3-2-1 capture"
        >
          {/* Camera shutter icon */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3"/>
            <path d="M20.39 6.6A9 9 0 1 0 21 12M3.61 17.4"/>
            <path d="M9 3H5a2 2 0 0 0-2 2v4m0 6v4a2 2 0 0 0 2 2h4m6 0h4a2 2 0 0 0 2-2v-4m0-6V5a2 2 0 0 0-2-2h-4"/>
          </svg>
          {snapState === 'countdown' ? 'Capturing…' : 'Capture'}
        </button>

        {/* Share */}
        <button
          className={styles.controlBtn}
          onClick={onShare}
          aria-label="Share snapshot"
          title="Share photo"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="18" cy="5" r="3"/>
            <circle cx="6" cy="12" r="3"/>
            <circle cx="18" cy="19" r="3"/>
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
          </svg>
          Share
        </button>

        {/* Stop */}
        <button
          className={`${styles.controlBtn} ${styles.controlBtnStop}`}
          onClick={onStop}
          aria-label="Stop camera"
          title="Stop try-on"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
          </svg>
          Stop
        </button>
      </div>
    </div>
  );
}
