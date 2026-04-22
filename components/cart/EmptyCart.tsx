import Link from "next/link";
import "@/styles/cart/coupon.css";

export default function EmptyCart() {
  return (
    <div className="empty-cart">
      <div className="empty-cart-icon">🛍️</div>

      <h2>Your Cart is Empty</h2>

      <p>
        Looks like you haven&apos;t added anything yet. Explore our beautiful
        jewelry collection!
      </p>

      <div className="empty-cart-actions">
        <Link href="/collections" className="btn-browse">
          Browse Collections
        </Link>
        <Link href="/wishlist" className="btn-wishlist">
          View Wishlist
        </Link>
      </div>
    </div>
  );
}
