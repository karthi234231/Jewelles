"use client";
import React, { useState, useMemo } from "react";
import products from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import SortDropdown from "@/components/common/SortDropdown";
import "@/styles/IndividualCategories.css";
import "@/styles/components/filter.css";

export default function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = React.use(params);
  const [notification, setNotification] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>("newest");

  const sortedProducts = useMemo(() => {
    const base = products.filter(
      (p) =>
        p.category &&
        category &&
        p.category.toLowerCase() === category.toLowerCase()
    );

    const sorted = [...base];
    if (sortBy === "price-asc") {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-desc") {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === "discount") {
      sorted.sort((a, b) => {
        const discA = a.oldPrice > 0 ? (a.oldPrice - a.price) / a.oldPrice : 0;
        const discB = b.oldPrice > 0 ? (b.oldPrice - b.price) / b.oldPrice : 0;
        return discB - discA;
      });
    }
    // "newest" = original order

    return sorted;
  }, [category, sortBy]);

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => {
      setNotification(null);
    }, 1500);
  };

  return (
    <div className="category-page flex flex-col min-h-screen max-w-[1200px] mx-auto bg-background-light dark:bg-background-dark text-gray-900 dark:text-white font-display">
      {/* Notification */}
      {notification && (
        <div className="notification show">{notification}</div>
      )}

      {/* Header row: title + sort */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          padding: "24px 20px 8px",
        }}
      >
        <h1 className="category-title capitalize text-3xl font-bold">
          {category.replace(/-/g, " ")}
        </h1>
        <SortDropdown value={sortBy} onChange={setSortBy} />
      </div>

      <main className="flex-1 p-5 bg-gray-100 dark:bg-gray-900">
        <div className="flex flex-wrap gap-6">
          {sortedProducts.map((product) => (
            <div
              key={product.id}
              className="
                w-1/2
                md:w-1/3
                lg:w-1/4
              "
            >
              <ProductCard
                product={product}
                onAddToCart={() =>
                  showNotification(`${product.name} added to cart!`)
                }
              />
            </div>
          ))}
        </div>
        <div className="h-24" />
      </main>
    </div>
  );
}
