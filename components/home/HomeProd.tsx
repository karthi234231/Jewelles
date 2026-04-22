"use client";

import { useState } from "react";
import products from "@/app/utils/products.json";
import ProductCard from "@/components/product/ProductCard";
import "@/styles/components/HomeProd.css";

export default function HomeProd() {
  const [notification, setNotification] = useState<string | null>(null);

  const featuredProducts = products.slice(0, 8);

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => {
      setNotification(null);
    }, 1500);
  };

  return (
    <section className="home-products-section">
      {notification && <div className="notification">{notification}</div>}
      <h2 className="featured-heading">Featured Products</h2>
      <p className="featured-subheading">Handpicked jewelry for every occasion</p>
      <div className="home-products-grid">
        {featuredProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onAddToCart={showNotification}
          />
        ))}
      </div>
    </section>
  );
}
