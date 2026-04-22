"use client";
import React, { useState, useMemo } from "react";
import products from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import FilterPanel from "@/components/common/FilterPanel";
import SortDropdown from "@/components/common/SortDropdown";
import "@/styles/components/filter.css";

// Derive unique categories from the actual product data
const ALL_CATEGORIES: string[] = [
  ...new Set(
    products
      .map((p) => p.category)
      .filter((c): c is string => Boolean(c))
  ),
];

const DEFAULT_PRICE_RANGE: [number, number] = [0, 10000];

function formatCategoryLabel(cat: string): string {
  return cat
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function CollectionsPage() {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>("newest");
  const [priceRange, setPriceRange] = useState<[number, number]>(DEFAULT_PRICE_RANGE);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [notification, setNotification] = useState<string | null>(null);

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => setNotification(null), 1500);
  };

  const handleReset = () => {
    setActiveCategory(null);
    setPriceRange(DEFAULT_PRICE_RANGE);
    setSearchQuery("");
    setSortBy("newest");
  };

  const filteredProducts = useMemo(() => {
    let filtered = [...products];

    // Category filter
    if (activeCategory) {
      filtered = filtered.filter((p) => p.category === activeCategory);
    }

    // Price range filter
    filtered = filtered.filter(
      (p) => p.price >= priceRange[0] && p.price <= priceRange[1]
    );

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.subtitle?.toLowerCase().includes(q) ?? false)
      );
    }

    // Sort
    if (sortBy === "price-asc") {
      filtered.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-desc") {
      filtered.sort((a, b) => b.price - a.price);
    } else if (sortBy === "discount") {
      filtered.sort((a, b) => {
        const discA = a.oldPrice > 0 ? (a.oldPrice - a.price) / a.oldPrice : 0;
        const discB = b.oldPrice > 0 ? (b.oldPrice - b.price) / b.oldPrice : 0;
        return discB - discA;
      });
    }
    // "newest" = original order (default)

    return filtered;
  }, [activeCategory, priceRange, searchQuery, sortBy]);

  return (
    <div className="collections-page">
      <div className="collections-container">
        {notification && (
          <div className="notification">{notification}</div>
        )}

        <div className="collections-header">
          <div>
            <h1 className="collections-title">
              {activeCategory ? formatCategoryLabel(activeCategory) : "All Collections"}
            </h1>
            <span className="collections-count">
              {filteredProducts.length} product{filteredProducts.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>

        <div className="collections-toolbar">
          <input
            className="collections-search"
            type="search"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search products"
          />
          <SortDropdown value={sortBy} onChange={setSortBy} />
        </div>

        <div className="collections-layout">
          <div className="filter-sidebar">
            <FilterPanel
              categories={ALL_CATEGORIES}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              priceRange={priceRange}
              onPriceRangeChange={setPriceRange}
              onReset={handleReset}
            />
          </div>

          <div className="collections-product-area">
            {/* Active filter chips */}
            {(activeCategory || priceRange[0] > 0 || priceRange[1] < 10000) && (
              <div className="active-filters">
                {activeCategory && (
                  <div className="active-filter-chip">
                    {formatCategoryLabel(activeCategory)}
                    <button
                      onClick={() => setActiveCategory(null)}
                      aria-label="Remove category filter"
                    >
                      &times;
                    </button>
                  </div>
                )}
                {priceRange[0] > 0 && (
                  <div className="active-filter-chip">
                    Min &#8377;{priceRange[0].toLocaleString("en-IN")}
                    <button
                      onClick={() => setPriceRange([0, priceRange[1]])}
                      aria-label="Remove min price filter"
                    >
                      &times;
                    </button>
                  </div>
                )}
                {priceRange[1] < 10000 && (
                  <div className="active-filter-chip">
                    Max &#8377;{priceRange[1].toLocaleString("en-IN")}
                    <button
                      onClick={() => setPriceRange([priceRange[0], 10000])}
                      aria-label="Remove max price filter"
                    >
                      &times;
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="collections-grid">
              {filteredProducts.length === 0 ? (
                <div className="empty-collections">
                  <h3>No products found</h3>
                  <p>Try adjusting your filters or search terms.</p>
                  <button className="btn-reset-inline" onClick={handleReset}>
                    Reset Filters
                  </button>
                </div>
              ) : (
                filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={showNotification}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
