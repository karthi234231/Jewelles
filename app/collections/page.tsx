"use client";

import React, { useState } from "react";
import products from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import "@/styles/IndividualCategories.css";
import "@/styles/CollectionsPage.css";
// Define the categories you want to show buttons for
const categories = ["Rings", "Necklaces", "Bracelets", "Earrings"];

export default function CollectionsPage() {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [notification, setNotification] = useState<string | null>(null);

  // If no category selected, show all products
  const filteredProducts = activeCategory
    ? products.filter(
        (p) =>
          p.category &&
          activeCategory &&
          p.category.toLowerCase() === activeCategory.toLowerCase()
      )
    : products;

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => setNotification(null), 1500);
  };

  return (
    <div className="collections-page flex flex-col min-h-screen max-w-[1200px] mx-auto bg-background-light dark:bg-background-dark text-gray-900 dark:text-white font-display">
      {/* Notification */}
      {notification && <div className="notification show">{notification}</div>}
     {/* Heading */}
      <h1 className="text-3xl font-bold mb-6 text-center capitalize">
        {activeCategory ? activeCategory : "All Collections"}
      </h1>
      {/* Capsule Category Buttons */}
      <div className="collection flex justify-center flex-wrap gap-4 mb-8 mt-4">
        <button
          onClick={() => setActiveCategory(null)}
          className={`px-6 py-2 rounded-full font-medium transition-all duration-300 ${
            activeCategory === null
              ? "bg-[#3E4F61] text-white shadow-md"
              : "bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-300"
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-6 cats py-2 rounded-full font-medium transition-all duration-300 ${
              activeCategory === cat ? "active" : ""
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

    
      {/* Products Grid */}
      <main className="flex-1 p-5 bg-gray-100 dark:bg-gray-900">
        <div className="flex flex-wrap gap-6">
          {filteredProducts.map((product, index) => (
            <div
              key={`${product.id}-${index}`}
              className="w-1/2 md:w-1/3 lg:w-1/4"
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
