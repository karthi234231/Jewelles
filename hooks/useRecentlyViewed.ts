import { useState, useCallback, useEffect, useRef } from 'react';

const STORAGE_KEY = 'joje_recently_viewed';
const MAX_ITEMS = 12;

export interface RecentlyViewedItem {
  id: string;
  viewedAt: number; // Unix timestamp
}

export interface UseRecentlyViewedReturn {
  recentIds: string[];
  addToRecentlyViewed: (id: string) => void;
  removeFromRecentlyViewed: (id: string) => void;
  clearRecentlyViewed: () => void;
  isRecentlyViewed: (id: string) => boolean;
}

function readFromStorage(): RecentlyViewedItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentlyViewedItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Record<string, unknown>).id === 'string' &&
        typeof (item as Record<string, unknown>).viewedAt === 'number'
    );
  } catch {
    return [];
  }
}

function writeToStorage(items: RecentlyViewedItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Silently ignore quota or security errors
  }
}

export default function useRecentlyViewed(): UseRecentlyViewedReturn {
  const [items, setItems] = useState<RecentlyViewedItem[]>(() => {
    if (typeof window === 'undefined') return [];
    return readFromStorage();
  });

  // Hydrate from localStorage after mount (handles SSR mismatch)
  useEffect(() => {
    setItems(readFromStorage());
  }, []);

  // Debounced write ref
  const writeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persistDebounced = useCallback((nextItems: RecentlyViewedItem[]) => {
    if (writeTimerRef.current !== null) {
      clearTimeout(writeTimerRef.current);
    }
    writeTimerRef.current = setTimeout(() => {
      writeToStorage(nextItems);
      writeTimerRef.current = null;
    }, 100);
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (writeTimerRef.current !== null) {
        clearTimeout(writeTimerRef.current);
        // Flush any pending write immediately on unmount
        const pending = writeTimerRef.current;
        clearTimeout(pending);
      }
    };
  }, []);

  const addToRecentlyViewed = useCallback(
    (id: string) => {
      setItems((prev) => {
        // Remove existing entry for dedup
        const deduped = prev.filter((item) => item.id !== id);
        // Prepend newest entry
        const next: RecentlyViewedItem[] = [
          { id, viewedAt: Date.now() },
          ...deduped,
        ].slice(0, MAX_ITEMS);
        persistDebounced(next);
        return next;
      });
    },
    [persistDebounced]
  );

  const removeFromRecentlyViewed = useCallback(
    (id: string) => {
      setItems((prev) => {
        const next = prev.filter((item) => item.id !== id);
        persistDebounced(next);
        return next;
      });
    },
    [persistDebounced]
  );

  const clearRecentlyViewed = useCallback(() => {
    setItems([]);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Silently ignore
      }
    }
    if (writeTimerRef.current !== null) {
      clearTimeout(writeTimerRef.current);
      writeTimerRef.current = null;
    }
  }, []);

  const isRecentlyViewed = useCallback(
    (id: string): boolean => items.some((item) => item.id === id),
    [items]
  );

  const recentIds = items.map((item) => item.id);

  return {
    recentIds,
    addToRecentlyViewed,
    removeFromRecentlyViewed,
    clearRecentlyViewed,
    isRecentlyViewed,
  };
}
