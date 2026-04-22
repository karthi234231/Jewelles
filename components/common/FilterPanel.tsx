"use client";
import React, { useState } from "react";
import "@/styles/components/filter.css";

interface FilterPanelProps {
  categories: string[];
  activeCategory: string | null;
  onCategoryChange: (cat: string | null) => void;
  priceRange: [number, number];
  onPriceRangeChange: (range: [number, number]) => void;
  onReset: () => void;
}

function formatCategoryLabel(cat: string): string {
  return cat
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function FilterPanel({
  categories,
  activeCategory,
  onCategoryChange,
  priceRange,
  onPriceRangeChange,
  onReset,
}: FilterPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (!isNaN(val) && val <= priceRange[1]) {
      onPriceRangeChange([val, priceRange[1]]);
    }
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (!isNaN(val) && val >= priceRange[0]) {
      onPriceRangeChange([priceRange[0], val]);
    }
  };

  return (
    <div className="filter-panel">
      {/* Mobile toggle button */}
      <button
        className="filter-toggle-btn"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        Filters {isOpen ? "▲" : "▼"}
      </button>

      {/* Panel body — always visible on md+, toggled on mobile */}
      <div className={`filter-panel-body${isOpen ? " open" : ""}`}>
        {/* Category section */}
        <div className="filter-section">
          <p className="filter-label">Category</p>
          <div className="filter-cats">
            <button
              className={`filter-cat-btn${activeCategory === null ? " active" : ""}`}
              onClick={() => onCategoryChange(null)}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                className={`filter-cat-btn${activeCategory === cat ? " active" : ""}`}
                onClick={() => onCategoryChange(cat)}
              >
                {formatCategoryLabel(cat)}
              </button>
            ))}
          </div>
        </div>

        {/* Price range section */}
        <div className="filter-section">
          <p className="filter-label">Price Range</p>
          <p style={{ fontSize: 13, color: "#555", marginBottom: 10 }}>
            &#8377;{priceRange[0].toLocaleString("en-IN")} &mdash; &#8377;{priceRange[1].toLocaleString("en-IN")}
          </p>
          <div className="price-inputs">
            <input
              type="number"
              className="price-input"
              value={priceRange[0]}
              min={0}
              placeholder="Min ₹"
              onChange={handleMinChange}
            />
            <span className="price-sep">—</span>
            <input
              type="number"
              className="price-input"
              value={priceRange[1]}
              min={0}
              placeholder="Max ₹"
              onChange={handleMaxChange}
            />
          </div>
        </div>

        {/* Reset */}
        <div className="filter-section">
          <button className="btn-reset" onClick={onReset}>
            Reset Filters
          </button>
        </div>
      </div>
    </div>
  );
}
