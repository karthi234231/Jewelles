"use client";

import { useCart } from "@/context/CartContext";
import styles from "@/styles/cart/OrderSummary.module.css";

interface OrderSummaryProps {
  couponDiscount?: number;
}

export default function OrderSummary({ couponDiscount = 0 }: OrderSummaryProps) {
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
  const shipping = subtotal >= 999 ? 0 : cartItems.length ? 50 : 0;

  const total = Math.max(0, subtotal + giftWrapTotal - couponDiscount + tax + shipping);

  return (
    <aside className={styles.summary}>
      <h3 className={styles.heading}>Order Summary</h3>

      <div className={styles.rows}>
        <div className={styles.row}>
          <span>Subtotal</span>
          <span>₹{subtotal.toLocaleString("en-IN")}</span>
        </div>

        {giftWrapTotal > 0 && (
          <div className={styles.row}>
            <span>Gift Wrap</span>
            <span>₹{giftWrapTotal}</span>
          </div>
        )}

        {couponDiscount > 0 && (
          <div className={styles.row} style={{ color: "#16a34a" }}>
            <span>Discount</span>
            <span>−₹{couponDiscount.toLocaleString("en-IN")}</span>
          </div>
        )}

        <div className={styles.row}>
          <span>Tax (5%)</span>
          <span>₹{tax}</span>
        </div>

        <div className={styles.row}>
          <span>Shipping</span>
          <span>{shipping === 0 ? <span style={{ color: "#16a34a", fontWeight: 600 }}>FREE</span> : `₹${shipping}`}</span>
        </div>
      </div>

      <div className={styles.total}>
        <span>Total</span>
        <span>₹{total.toLocaleString("en-IN")}</span>
      </div>
    </aside>
  );
}
