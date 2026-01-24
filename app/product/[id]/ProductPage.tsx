"use client";

import { useCart } from "@/context/CartContext";
import { useRef, useState } from "react";
import styles from "@/styles/product/ProductPage.module.css";

interface Product {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  oldPrice?: number;
  description?: string;
  images: string[];
}

export default function ProductPage({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [notification, setNotification] = useState<string | null>(null);

  const handleScroll = () => {
    if (!containerRef.current) return;
    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;
    const index = Math.round(scrollLeft / width);
    setCurrentIndex(index);
  };

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => {
      setNotification(null);
    }, 1500); // fade out after 1.5s
  };

  const handleAddToCart = () => {
    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      qty: 1,
      image: product.images[0] || "",
      subtitle: product.subtitle || "",
    });
    showNotification(`${product.name} added to cart!`);
  };

  return (
    <div className={styles.page}>
      {/* Notification */}
      {notification && (
        <div className={`${styles.notification} ${styles.show}`}>
          {notification}
        </div>
      )}

      {/* Gallery */}
      <div className={styles.gallery}>
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className={`${styles.scrollContainer} no-scrollbar`}
        >
          {product.images.map((img, i) => (
            <div key={i} className={styles.imageWrapper}>
              <img src={img} alt={`Product image ${i + 1}`} className={styles.image} />
            </div>
          ))}
        </div>
        <div className={styles.counter}>
          {Math.min(currentIndex + 1, product.images.length)} / {product.images.length}
        </div>
      </div>

      {/* Info */}
      <section className={styles.info}>
        <div className={styles.priceRow}>
          {product.oldPrice && <span className={styles.oldPrice}>₹{product.oldPrice}</span>}
          <span className={styles.price}>₹{product.price}</span>
        </div>
        <p className={styles.tax}>MRP incl. of all taxes</p>

        <h2 className={styles.title}>{product.name}</h2>
        {product.subtitle && <p className={styles.subtitle}>{product.subtitle}</p>}
        {product.description && <p className={styles.description}>{product.description}</p>}
      </section>

      {/* Bottom Bar */}
      <div className={styles.bar}>
        <div className={styles.gift}>
          <input type="checkbox" id="gift" />
          <label htmlFor="gift">
            Is this a <b>Gift?</b> 🎁 Wrap it for ₹50
          </label>
        </div>

        <div className={styles.actions}>
          <button className={styles.buy} onClick={() => showNotification("Buy Now clicked!")}>
            Buy Now
          </button>
          <button className={styles.cart} onClick={handleAddToCart}>
            Add To Cart
          </button>
        </div>
      </div>
    </div>
  );
}
