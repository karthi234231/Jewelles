"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import allProducts from "@/app/utils/products.json";
import "@/styles/components/search.css";

/* ---- Types ---- */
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

interface SearchBarProps {
  onClose?: () => void;
  autoFocus?: boolean;
}

const RECENT_KEY = "joje_recent_searches";
const MAX_RESULTS = 6;
const MAX_RECENT = 5;
const DEBOUNCE_MS = 200;

/* ---- Helpers ---- */
function getRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getRecentSearches();
    const updated = [term, ...current.filter((t) => t !== term)].slice(
      0,
      MAX_RECENT
    );
    localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
  } catch {
    /* ignore */
  }
}

/** Score a product against a query for relevance ranking.
 *  Higher score = closer match. */
function scoreProduct(product: Product, query: string): number {
  const q = query.toLowerCase();
  const name = product.name.toLowerCase();
  const subtitle = product.subtitle.toLowerCase();
  const category = product.category.toLowerCase();
  const description = product.description.toLowerCase();

  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (name.includes(q)) return 60;
  if (subtitle.includes(q) || category.includes(q)) return 40;
  if (description.includes(q)) return 20;
  return 0;
}

function filterProducts(query: string): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return (allProducts as Product[])
    .map((p) => ({ product: p, score: scoreProduct(p, q) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ product }) => product)
    .slice(0, MAX_RESULTS);
}

/* ---- Formatting ---- */
function formatPrice(price: number): string {
  return `₹${price.toLocaleString("en-IN")}`;
}

function formatCategory(cat: string): string {
  return cat
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ================================================================
   COMPONENT
   ================================================================ */
export default function SearchBar({ onClose, autoFocus = false }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showImageComingSoon, setShowImageComingSoon] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* Hydrate recent searches once on the client */
  useEffect(() => {
    setRecentSearches(getRecentSearches());
  }, []);

  /* Auto-focus */
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  /* Debounced filtering */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      if (query.trim()) {
        setResults(filterProducts(query));
      } else {
        setResults([]);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  /* Close dropdown on outside click */
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* Keyboard handler */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        setQuery("");
        setResults([]);
        setShowDropdown(false);
        if (onClose) onClose();
      }
    },
    [onClose]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    setShowDropdown(true);
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setShowDropdown(false);
    inputRef.current?.focus();
  };

  const handleResultClick = (product: Product) => {
    saveRecentSearch(product.name);
    setRecentSearches(getRecentSearches());
    setQuery("");
    setResults([]);
    setShowDropdown(false);
    if (onClose) onClose();
  };

  const handleRecentClick = (term: string) => {
    setQuery(term);
    setShowDropdown(true);
    inputRef.current?.focus();
  };

  const showResults = showDropdown && query.trim().length > 0;
  const showRecent =
    showDropdown && query.trim().length === 0 && recentSearches.length > 0;

  return (
    <div className="search-input-wrapper" ref={wrapperRef} style={{ position: "relative" }}>
      {/* Magnifying-glass icon (inline SVG — no extra dep) */}
      <span className="search-icon" aria-hidden="true">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </span>

      {/* Text input */}
      <input
        ref={inputRef}
        type="text"
        className="search-input"
        placeholder="Search jewellery, idols, gifts…"
        value={query}
        onChange={handleInputChange}
        onFocus={() => setShowDropdown(true)}
        onKeyDown={handleKeyDown}
        aria-label="Search products"
        autoComplete="off"
      />

      {/* Image search button */}
      <button
        className="search-image-btn"
        onClick={() => setShowImageComingSoon(true)}
        aria-label="Search by image (coming soon)"
        type="button"
        title="Image search — coming soon"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      </button>

      {/* Image search coming-soon popup */}
      {showImageComingSoon && (
        <div className="search-img-coming-soon" role="status">
          <span className="search-img-soon-badge">Coming Soon</span>
          <p>Image search is on its way! Search by text for now.</p>
          <button
            className="search-img-soon-close"
            onClick={() => setShowImageComingSoon(false)}
            type="button"
            aria-label="Dismiss"
          >
            Got it
          </button>
        </div>
      )}

      {/* Clear button */}
      {query.length > 0 && (
        <button
          className="search-clear"
          onClick={handleClear}
          aria-label="Clear search"
          type="button"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}

      {/* ---- Dropdown ---- */}
      {(showResults || showRecent) && (
        <div className="search-results" role="listbox">

          {/* Recent searches (no query) */}
          {showRecent && (
            <>
              <div className="search-recent-header">Recent searches</div>
              {recentSearches.map((term) => (
                <button
                  key={term}
                  className="search-recent-item"
                  onClick={() => handleRecentClick(term)}
                  type="button"
                  role="option"
                  aria-selected="false"
                >
                  <span className="search-recent-icon" aria-hidden="true">
                    {/* Clock icon */}
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </span>
                  {term}
                </button>
              ))}
            </>
          )}

          {/* Active results */}
          {showResults && results.length > 0 &&
            results.map((product) => (
              <Link
                key={product.id}
                href={`/product/${product.id}`}
                className="search-result-item"
                onClick={() => handleResultClick(product)}
                role="option"
                aria-selected="false"
              >
                {/* Thumbnail */}
                <img
                  src={product.images[0] ?? ""}
                  alt={product.name}
                  className="search-result-img"
                  width={48}
                  height={48}
                  loading="lazy"
                />

                {/* Info */}
                <div className="search-result-info">
                  <span className="search-result-name">{product.name}</span>
                  <span className="search-result-cat">
                    {formatCategory(product.category)}
                  </span>
                </div>

                {/* Price */}
                <span className="search-result-price">
                  {formatPrice(product.price)}
                </span>
              </Link>
            ))}

          {/* No results */}
          {showResults && results.length === 0 && (
            <div className="search-no-results">
              <p>
                No products found for{" "}
                <strong>&ldquo;{query}&rdquo;</strong>
              </p>
              <Link
                href="/collections"
                className="search-browse-link"
                onClick={() => { setShowDropdown(false); if (onClose) onClose(); }}
              >
                Browse All Collections
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
