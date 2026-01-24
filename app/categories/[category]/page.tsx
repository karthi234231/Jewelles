"use client";
import React, { useState } from "react";
import products from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import "@/styles/IndividualCategories.css";

export default function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = React.use(params); // unwrap the Promise without async
  const [notification, setNotification] = useState<string | null>(null);

  const filteredProducts = products.filter(
    (p) =>
      p.category &&
      category &&
      p.category.toLowerCase() === category.toLowerCase()
  );

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => {
      setNotification(null);
    }, 1500); // auto fade-out after 1.5s
  };

  return (
    <div className="category-page flex flex-col min-h-screen max-w-[1200px] mx-auto bg-background-light dark:bg-background-dark text-gray-900 dark:text-white font-display">
      {/* Notification */}
      {notification && (
        <div className="notification show">
          {notification}
        </div>
      )}

      <h1 className="category-title capitalize text-center text-3xl font-bold mb-6">
        {category}
      </h1>

      <main className="flex-1 p-5 bg-gray-100 dark:bg-gray-900">
        <div className="flex flex-wrap gap-6">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className="
                w-1/2        /* 2 cards per row on mobile */
                md:w-1/3     /* 3 cards per row on medium screens */
                lg:w-1/4     /* 4 cards per row on large screens */
              "
            >
              {/* Pass showNotification down to ProductCard */}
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
