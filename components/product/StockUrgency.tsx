"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import styles from "@/styles/product/StockUrgency.module.css";

interface StockUrgencyProps {
  productId: string;
  price: number;
}

/* ─── djb2 hash — deterministic, fast ───────────────────────────────────── */

function djb2(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
    hash = hash >>> 0; // keep unsigned 32-bit
  }
  return hash;
}

/* Seeded LCG pseudo-random — returns [0, 1) from a numeric seed */
function seededRandom(seed: number): () => number {
  let s = seed;
  return function () {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function seededInt(seed: number, offset: number, min: number, max: number): number {
  const rand = seededRandom(seed + offset);
  return min + Math.floor(rand() * (max - min + 1));
}

/* ─── Component ──────────────────────────────────────────────────────────── */

export default function StockUrgency({ productId, price }: StockUrgencyProps) {
  const hash = useMemo(() => djb2(productId), [productId]);

  // Stable seeded values per product
  const initialViewers = useMemo(() => seededInt(hash, 0, 8, 28), [hash]);
  const stockLevel = useMemo(() => seededInt(hash, 1, 2, 5), [hash]);
  const purchaseCount = useMemo(() => seededInt(hash, 2, 3, 8), [hash]);

  const [viewers, setViewers] = useState(initialViewers);

  // Update viewers every 45 seconds by ±1–2 (never below 5)
  const updateViewers = useCallback(() => {
    setViewers((prev) => {
      const delta = Math.random() < 0.5 ? 1 : 2;
      const direction = Math.random() < 0.5 ? 1 : -1;
      return Math.max(5, prev + delta * direction);
    });
  }, []);

  useEffect(() => {
    const id = setInterval(updateViewers, 45_000);
    return () => clearInterval(id);
  }, [updateViewers]);

  const showPurchases = price < 3000;

  return (
    <div className={styles.wrapper}>
      {/* Viewer count */}
      <div className={styles.viewerRow}>
        <span className={styles.dot} aria-hidden="true" />
        <span aria-live="polite" aria-atomic="true">
          <span className={styles.viewerCount}>{viewers.toLocaleString("en-IN")}</span>
          {" people viewing this right now"}
        </span>
      </div>

      {/* Stock urgency */}
      <div className={styles.stockRow} role="status" aria-live="polite" aria-atomic="true">
        <span className={styles.stockIcon} aria-hidden="true">&#9888;&#65039;</span>
        <span>
          Only{" "}
          <span className={styles.stockCount}>{stockLevel.toLocaleString("en-IN")}</span>
          {" left in stock — order soon!"}
        </span>
      </div>

      {/* Recent purchases */}
      {showPurchases && (
        <div className={styles.purchaseRow}>
          <span className={styles.purchaseIcon} aria-hidden="true">&#128722;</span>
          <span>
            <span className={styles.purchaseCount}>{purchaseCount.toLocaleString("en-IN")}</span>
            {" people bought this in the last 24 hours"}
          </span>
        </div>
      )}
    </div>
  );
}
