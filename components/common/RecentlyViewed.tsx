"use client";

import Link from 'next/link';
import { useRef, useState, useCallback, useEffect } from 'react';
import useRecentlyViewed from '@/hooks/useRecentlyViewed';
import allProducts from '@/app/utils/products.json';
import '@/styles/components/recently-viewed.css';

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

export interface RecentlyViewedProps {
  currentProductId?: string;
  maxItems?: number;
  title?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const products = allProducts as Product[];
const CARD_WIDTH_MOBILE = 140 + 12;  // width + gap
const CARD_WIDTH_TABLET = 180 + 12;
const CARD_WIDTH_DESKTOP = 200 + 12;

function getCardWidth(): number {
  if (typeof window === 'undefined') return CARD_WIDTH_MOBILE;
  if (window.innerWidth >= 1024) return CARD_WIDTH_DESKTOP;
  if (window.innerWidth >= 640) return CARD_WIDTH_TABLET;
  return CARD_WIDTH_MOBILE;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function RecentlyViewed({
  currentProductId,
  maxItems = 8,
  title = 'Recently Viewed',
}: RecentlyViewedProps) {
  const { recentIds, clearRecentlyViewed } = useRecentlyViewed();

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Build product list: filter current product ID, map IDs to objects
  const displayProducts = recentIds
    .filter((id) => id !== currentProductId)
    .slice(0, maxItems)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => p !== undefined);

  // Don't render with fewer than 2 items
  if (displayProducts.length < 2) return null;

  // ─── Scroll arrow state ───────────────────────────────────────────────────

  const updateArrowState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  }, []);

  // Set initial arrow state after mount / when displayProducts changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    updateArrowState();
  }, [displayProducts.length, updateArrowState]);

  const scrollLeft = useCallback(() => {
    scrollRef.current?.scrollBy({ left: -getCardWidth(), behavior: 'smooth' });
  }, []);

  const scrollRight = useCallback(() => {
    scrollRef.current?.scrollBy({ left: getCardWidth(), behavior: 'smooth' });
  }, []);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <section className="rv-section" aria-label={title}>
      {/* Header */}
      <div className="rv-header">
        <h2 className="rv-title">{title}</h2>
        <button
          className="rv-clear-btn"
          onClick={clearRecentlyViewed}
          aria-label="Clear recently viewed history"
        >
          Clear history
        </button>
      </div>

      {/* Scroll strip with arrows */}
      <div className="rv-scroll-wrapper">
        {/* Left arrow */}
        <button
          className="rv-arrow rv-arrow-left"
          onClick={scrollLeft}
          aria-label="Scroll left"
          aria-hidden={!canScrollLeft}
          tabIndex={canScrollLeft ? 0 : -1}
          style={{ opacity: canScrollLeft ? 1 : 0.35, pointerEvents: canScrollLeft ? 'auto' : 'none' }}
        >
          &#8592;
        </button>

        {/* Scroll container */}
        <div
          ref={scrollRef}
          className="rv-scroll"
          onScroll={updateArrowState}
          role="list"
        >
          {displayProducts.map((product) => (
            <Link
              key={product.id}
              href={`/product/${product.id}`}
              className="rv-card"
              role="listitem"
              aria-label={`View ${product.name}`}
            >
              <img
                src={product.images[0] ?? ''}
                alt={product.subtitle ? `${product.name} - ${product.subtitle}` : product.name}
                className="rv-image"
                loading="lazy"
                width={200}
                height={267}
              />
              <div className="rv-info">
                <p className="rv-name">{product.name}</p>
                <p className="rv-price">&#8377;{product.price.toLocaleString('en-IN')}</p>
                <span className="rv-view-link" aria-hidden="true">View</span>
              </div>
            </Link>
          ))}
        </div>

        {/* Right arrow */}
        <button
          className="rv-arrow rv-arrow-right"
          onClick={scrollRight}
          aria-label="Scroll right"
          aria-hidden={!canScrollRight}
          tabIndex={canScrollRight ? 0 : -1}
          style={{ opacity: canScrollRight ? 1 : 0.35, pointerEvents: canScrollRight ? 'auto' : 'none' }}
        >
          &#8594;
        </button>
      </div>
    </section>
  );
}
