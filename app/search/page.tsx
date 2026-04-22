"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import allProducts from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import SearchBar from "@/components/common/SearchBar";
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

/* ---- Popular category suggestions shown in empty state ---- */
const POPULAR_CATEGORIES = [
  { label: "Silver Idols", slug: "silver-idols" },
  { label: "Gold Chains", slug: "gold-chains" },
  { label: "Rings", slug: "rings" },
  { label: "Earrings", slug: "earrings" },
  { label: "Necklaces", slug: "necklaces" },
  { label: "Bracelets", slug: "bracelets" },
  { label: "Festive Items", slug: "festive" },
];

/* ---- Relevance scoring (same logic as SearchBar) ---- */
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

function searchProducts(query: string): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return (allProducts as Product[])
    .map((p) => ({ product: p, score: scoreProduct(p, q) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ product }) => product);
}

/* ================================================================
   INNER COMPONENT — reads URL search params
   ================================================================ */
function SearchPageInner() {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";

  const [notification, setNotification] = useState<string | null>(null);

  const results = searchProducts(urlQuery);

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => setNotification(null), 1500);
  };

  /* Keep page title in sync */
  useEffect(() => {
    document.title = urlQuery
      ? `Search: "${urlQuery}" — JOJEWELLS`
      : "Search — JOJEWELLS";
  }, [urlQuery]);

  return (
    <div className="search-page">
      <div className="search-page-inner">

        {/* ---- Cart notification toast ---- */}
        {notification && (
          <div
            style={{
              position: "fixed",
              bottom: "24px",
              left: "50%",
              transform: "translateX(-50%)",
              background: "#222",
              color: "#fff",
              padding: "10px 24px",
              borderRadius: "99px",
              fontSize: "14px",
              fontWeight: 500,
              zIndex: 2000,
              whiteSpace: "nowrap",
              boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
            }}
          >
            {notification}
          </div>
        )}

        {/* ---- Page header ---- */}
        <div className="search-page-header">
          <Link href="/" className="search-back-btn" aria-label="Go back">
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
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
          </Link>
          <h1 className="search-page-title">Search Results</h1>
        </div>

        {/* ---- Inline search bar ---- */}
        <div className="search-bar-wrap">
          <SearchBar />
        </div>

        {/* ---- Results meta line ---- */}
        {urlQuery && (
          <p className="search-results-meta">
            {results.length > 0 ? (
              <>
                <strong>{results.length}</strong>{" "}
                {results.length === 1 ? "result" : "results"} for{" "}
                <strong>&ldquo;{urlQuery}&rdquo;</strong>
              </>
            ) : (
              <>
                No results for <strong>&ldquo;{urlQuery}&rdquo;</strong>
              </>
            )}
          </p>
        )}

        {/* ---- Product grid ---- */}
        {results.length > 0 && (
          <div className="search-results-grid">
            {results.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={showNotification}
              />
            ))}
          </div>
        )}

        {/* ---- Empty state ---- */}
        {urlQuery && results.length === 0 && (
          <div className="search-empty-state">
            <div className="search-empty-icon">
              <svg
                width="64"
                height="64"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ccc"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <p className="search-empty-title">
              No products found for &ldquo;{urlQuery}&rdquo;
            </p>
            <p className="search-empty-subtitle">
              Try a different keyword or browse our popular categories below.
            </p>

            <p className="search-suggestions-title">Browse by category</p>
            <div className="search-suggestions-list">
              {POPULAR_CATEGORIES.map(({ label, slug }) => (
                <Link
                  key={slug}
                  href={`/collections?category=${slug}`}
                  className="search-suggestion-pill"
                >
                  {label}
                </Link>
              ))}
              <Link href="/collections" className="search-suggestion-pill">
                All Collections
              </Link>
            </div>
          </div>
        )}

        {/* ---- Default (no query yet) state ---- */}
        {!urlQuery && (
          <div className="search-empty-state">
            <div className="search-empty-icon">
              <svg
                width="64"
                height="64"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ccc"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>
            <p className="search-empty-title">What are you looking for?</p>
            <p className="search-empty-subtitle">
              Type in the search box above to find jewellery, idols, gifts and more.
            </p>

            <p className="search-suggestions-title">Popular categories</p>
            <div className="search-suggestions-list">
              {POPULAR_CATEGORIES.map(({ label, slug }) => (
                <Link
                  key={slug}
                  href={`/collections?category=${slug}`}
                  className="search-suggestion-pill"
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

/* ================================================================
   PAGE EXPORT — wrapped in Suspense (required for useSearchParams)
   ================================================================ */
export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            paddingTop: "76px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#888",
            fontSize: "15px",
          }}
        >
          Loading search…
        </div>
      }
    >
      <SearchPageInner />
    </Suspense>
  );
}
