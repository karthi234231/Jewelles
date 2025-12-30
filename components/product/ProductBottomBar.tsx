"use client";

import { useCart } from "@/context/CartContext";
import styles from "@/styles/product/ProductBottomBar.module.css";

interface ProductBottomBarProps {
  id: string;
  name: string;
  price: number;
  image?: string;
}

export default function ProductBottomBar({ id, name, price, image }: ProductBottomBarProps) {
  const { addToCart } = useCart();

  const handleAddToCart = () => {
    addToCart({ id, name, price, qty: 1, image: image || "", subtitle: "" });
    alert(`${name} added to cart!`);
  };

  return (
    <div className={styles.bar}>
      <div className={styles.gift}>
        <input type="checkbox" />
        <span>
          Is this a <b>Gift?</b> 🎁 Wrap it for ₹50
        </span>
      </div>

      <div className={styles.actions}>
        <button className={styles.buy} onClick={() => alert("Buy Now")}>
          Buy Now
        </button>

        <button className={styles.cart} onClick={handleAddToCart}>
          Add To Cart
        </button>
      </div>
    </div>
  );
}
