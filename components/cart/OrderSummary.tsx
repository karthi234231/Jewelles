"use client";

import { useCart } from "@/context/CartContext";
import styles from "@/styles/cart/OrderSummary.module.css";

export default function OrderSummary() {
  const { cartItems } = useCart();

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );

  const giftWrapTotal = cartItems.reduce(
    (sum, item) =>
      item.giftWrap ? sum + 50 * item.qty : sum,
    0
  );

  const tax = Math.round((subtotal + giftWrapTotal) * 0.05);
  const shipping = cartItems.length ? 50 : 0;

  const total = subtotal + giftWrapTotal + tax + shipping;

  return (
    <aside className={styles.summary}>
      <h3 className={styles.heading}>Order Summary</h3>

      <div className={styles.rows}>
        <div className={styles.row}>
          <span>Subtotal</span>
          <span>₹{subtotal}</span>
        </div>

        {giftWrapTotal > 0 && (
          <div className={styles.row}>
            <span>Gift Wrap</span>
            <span>₹{giftWrapTotal}</span>
          </div>
        )}

        <div className={styles.row}>
          <span>Tax (5%)</span>
          <span>₹{tax}</span>
        </div>

        <div className={styles.row}>
          <span>Shipping</span>
          <span>₹{shipping}</span>
        </div>
      </div>

      <div className={styles.total}>
        <span>Total</span>
        <span>₹{total}</span>
      </div>
    </aside>
  );
}
