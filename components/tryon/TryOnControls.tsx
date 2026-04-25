'use client';
// components/tryon/TryOnControls.tsx
// Bottom action bar — stop, download, share buttons.

import styles from '@/styles/tryon/tryon.module.css';

interface Props {
  isActive: boolean;
  onStop: () => void;
  onDownload: () => void;
  onShare: () => void;
  selectedName?: string;
  selectedProductId?: string;
}

export default function TryOnControls({ isActive, onStop, onDownload, onShare, selectedName, selectedProductId }: Props) {
  if (!isActive) return null;

  return (
    <div className={styles.controls}>
      {selectedName && (
        <span className={styles.controlsLabel}>Wearing: {selectedName}</span>
      )}
      <div className={styles.controlsBtns}>
        {selectedProductId && (
          <a
            href={`/products/${selectedProductId}`}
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

        <button
          className={styles.controlBtn}
          onClick={onDownload}
          aria-label="Download snapshot"
          title="Save photo"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Save
        </button>

        <button
          className={styles.controlBtn}
          onClick={onShare}
          aria-label="Share snapshot"
          title="Share photo"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
          Share
        </button>

        <button
          className={`${styles.controlBtn} ${styles.controlBtnStop}`}
          onClick={onStop}
          aria-label="Stop camera"
          title="Stop try-on"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          </svg>
          Stop
        </button>
      </div>
    </div>
  );
}
