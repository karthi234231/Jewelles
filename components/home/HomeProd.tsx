"use client";

import React, { useState } from "react";
import products from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import "@/styles/IndividualCategories.css";
export default function HomeProd() {
  const [notification, setNotification] = useState<string | null>(null);

  // Pick exactly 4 products
  const featuredProducts = products.slice(0, 4);

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => {
      setNotification(null);
    }, 1500); // auto fade-out after 1.5s
  };

  return (
    <section className="home-products flex flex-col min-h-screen max-w-[1200px] mx-auto px-6 py-10 bg-background-light dark:bg-background-dark text-gray-900 dark:text-white font-display">
      {/* Notification */}
      {notification && (
        <div className="notification show">
          {notification}
        </div>
      )}

       <h1 className="home-products category-title capitalize text-center text-3xl font-bold mb-6">
             Featured Products
           </h1>
      <main className="flex-1 p-5 bg-gray-100 dark:bg-gray-900">
        <div className="flex flex-wrap gap-6">
          {featuredProducts.map((product) => (
            <div
              key={product.id}
              className="
                w-1/2        /* Always 2 cards per row */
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
      </main>
    </section>
  );
}
