import { useState, useCallback, useMemo, useEffect } from 'react';
import allProducts from '@/app/utils/products.json';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BehaviorEvent {
  type: 'product_view' | 'wishlist_add' | 'cart_add' | 'category_browse' | 'search';
  payload: {
    productId?: string;
    category?: string;
    searchQuery?: string;
  };
  timestamp: number;
}

export interface CategoryScore {
  category: string;
  score: number;
}

export interface UseRecommendationsReturn {
  recommendedIds: string[];
  trackEvent: (event: Omit<BehaviorEvent, 'timestamp'>) => void;
  clearHistory: () => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const BEHAVIOR_KEY = 'joje_behavior_events';
const RECENTLY_VIEWED_KEY = 'joje_recently_viewed';
const MAX_EVENTS = 100;
const TOP_N = 8;

const NOW_MS = () => Date.now();
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

// ─── Product shape derived from JSON ──────────────────────────────────────────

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

const products = allProducts as Product[];

// ─── Standalone helpers (usable outside hook context) ─────────────────────────

function readEvents(): BehaviorEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(BEHAVIOR_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is BehaviorEvent =>
        typeof e === 'object' &&
        e !== null &&
        typeof (e as Record<string, unknown>).type === 'string' &&
        typeof (e as Record<string, unknown>).timestamp === 'number'
    );
  } catch {
    return [];
  }
}

function writeEvents(events: BehaviorEvent[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BEHAVIOR_KEY, JSON.stringify(events));
  } catch {
    // Silently ignore quota or security errors
  }
}

function readRecentlyViewedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is { id: string; viewedAt: number } =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as Record<string, unknown>).id === 'string'
      )
      .map((item) => item.id);
  } catch {
    return [];
  }
}

/**
 * Appends an event to localStorage and trims to last MAX_EVENTS.
 * Can be called from non-hook contexts (e.g., Server Actions, event handlers).
 */
export function trackEvent(event: Omit<BehaviorEvent, 'timestamp'>): void {
  if (typeof window === 'undefined') return;
  const existing = readEvents();
  const next: BehaviorEvent[] = [
    ...existing,
    { ...event, timestamp: NOW_MS() },
  ].slice(-MAX_EVENTS);
  writeEvents(next);
}

// ─── Time-decay weight ────────────────────────────────────────────────────────

function timeDecayWeight(timestamp: number): number {
  const age = NOW_MS() - timestamp;
  if (age <= HOUR_MS) return 1.0;
  if (age <= DAY_MS) return 0.7;
  if (age <= WEEK_MS) return 0.3;
  return 0.1;
}

// ─── Scoring ─────────────────────────────────────────────────────────────────

function computeRecommendedIds(events: BehaviorEvent[]): string[] {
  // Build a map of productId → category for fast lookup
  const productCategoryMap = new Map<string, string>(
    products.map((p) => [p.id, p.category])
  );

  // Accumulate raw category scores
  const rawScores = new Map<string, number>();

  for (const event of events) {
    const decay = timeDecayWeight(event.timestamp);
    const { type, payload } = event;

    // Resolve which category this event belongs to
    let resolvedCategory: string | undefined;

    if (
      (type === 'product_view' || type === 'wishlist_add' || type === 'cart_add') &&
      payload.productId
    ) {
      resolvedCategory = productCategoryMap.get(payload.productId);
    } else if (type === 'category_browse' && payload.category) {
      resolvedCategory = payload.category;
    }

    if (!resolvedCategory) continue;

    // Base signal weights
    let signal = 0;
    if (type === 'product_view') signal = 2;
    else if (type === 'wishlist_add') signal = 5;
    else if (type === 'cart_add') signal = 8;
    else if (type === 'category_browse') signal = 1;

    const current = rawScores.get(resolvedCategory) ?? 0;
    rawScores.set(resolvedCategory, current + signal * decay);
  }

  // Normalize scores to [0, 1]
  const maxScore = Math.max(...Array.from(rawScores.values()), 1);
  const normalizedScores = new Map<string, number>(
    Array.from(rawScores.entries()).map(([cat, score]) => [cat, score / maxScore])
  );

  // Get already-viewed IDs to exclude
  const viewedIds = new Set(readRecentlyViewedIds());

  // Score each product
  const scored: Array<{ id: string; score: number }> = products
    .filter((p) => !viewedIds.has(p.id))
    .map((p) => {
      const categoryScore = normalizedScores.get(p.category) ?? 0;
      const discountBonus = p.oldPrice > p.price ? 0.15 : 0;
      const multiImageBonus = p.images.length > 1 ? 0.05 : 0;
      const score = categoryScore * (1 + discountBonus) * (1 + multiImageBonus);
      return { id: p.id, score };
    });

  // Sort descending by score, return top N
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, TOP_N)
    .map((s) => s.id);
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export default function useRecommendations(): UseRecommendationsReturn {
  const [events, setEvents] = useState<BehaviorEvent[]>(() => {
    if (typeof window === 'undefined') return [];
    return readEvents();
  });

  // Hydrate from localStorage after mount
  useEffect(() => {
    setEvents(readEvents());
  }, []);

  const recommendedIds = useMemo<string[]>(() => {
    if (typeof window === 'undefined') return [];
    return computeRecommendedIds(events);
  }, [events]);

  const trackEventHook = useCallback(
    (event: Omit<BehaviorEvent, 'timestamp'>): void => {
      const withTimestamp: BehaviorEvent = { ...event, timestamp: NOW_MS() };
      setEvents((prev) => {
        const next = [...prev, withTimestamp].slice(-MAX_EVENTS);
        writeEvents(next);
        return next;
      });
    },
    []
  );

  const clearHistory = useCallback((): void => {
    setEvents([]);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(BEHAVIOR_KEY);
      } catch {
        // Silently ignore
      }
    }
  }, []);

  return { recommendedIds, trackEvent: trackEventHook, clearHistory };
}
