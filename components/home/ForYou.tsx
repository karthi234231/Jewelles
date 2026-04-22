"use client";

import { useState, useCallback, useMemo } from 'react';
import useRecommendations from '@/hooks/useRecommendations';
import ProductCard from '@/components/product/ProductCard';
import allProducts from '@/app/utils/products.json';
import '@/styles/components/for-you.css';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  price: number;
  oldPrice: number;
  images: string[];
  description: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const products = allProducts as Product[];
const BEHAVIOR_KEY = 'joje_behavior_events';
const MIN_EVENTS_FOR_PERSONALIZED = 3;
const MIN_RECOMMENDATIONS = 4;
const FALLBACK_COUNT = 4;

// ─── Helper ───────────────────────────────────────────────────────────────────

function getEventCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(BEHAVIOR_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ForYou() {
  const { recommendedIds, trackEvent } = useRecommendations();

  // Force re-render key for the "Refresh" button
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  // Determine personalization state
  const isPersonalized = useMemo(
    () => getEventCount() >= MIN_EVENTS_FOR_PERSONALIZED,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshKey]
  );

  // Build product list — fall back to first FALLBACK_COUNT products if < MIN_RECOMMENDATIONS
  const displayProducts = useMemo<Product[]>(() => {
    if (recommendedIds.length >= MIN_RECOMMENDATIONS) {
      return recommendedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => p !== undefined);
    }
    // Fallback: top 4 by array order (newest / bestsellers)
    return products.slice(0, FALLBACK_COUNT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommendedIds, refreshKey]);

  const sectionTitle = isPersonalized ? 'For You' : 'Trending Now';
  const sectionSubtitle = isPersonalized
    ? 'Based on your browsing'
    : 'Our bestsellers this season';

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <section className="fy-section" aria-label={sectionTitle} key={refreshKey}>
      {/* Header */}
      <header className="fy-header">
        <div className="fy-title-row">
          <h2 className="fy-title">{sectionTitle}</h2>
          {isPersonalized && (
            <span className="fy-badge" aria-label="Personalized recommendations">
              Personalized
            </span>
          )}
          <button
            className="fy-refresh"
            onClick={handleRefresh}
            aria-label="Refresh recommendations"
            title="Refresh recommendations"
          >
            {/* Refresh icon (SVG) */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </button>
        </div>
        <p className="fy-subtitle">{sectionSubtitle}</p>
      </header>

      {/* Product grid */}
      <div className="fy-grid" role="list">
        {displayProducts.map((product) => (
          <div key={product.id} role="listitem">
            <ProductCard
              product={product}
              onAddToCart={() => {
                // Track cart_add behavioral event for the recommendation engine
                trackEvent({
                  type: 'cart_add',
                  payload: { productId: product.id, category: product.category },
                });
              }}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
