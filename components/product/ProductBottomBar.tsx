"use client";

import styles from "@/styles/product/ProductBottomBar.module.css";

export default function ProductBottomBar() {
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

        <button className={styles.cart} onClick={() => alert("Added to Cart")}>
          Add To Cart
        </button>
      </div>
    </div>
  );
}
