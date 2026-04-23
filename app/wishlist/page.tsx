"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useWishlist } from "@/context/WishlistContext";
import { useCart } from "@/context/CartContext";
import "@/styles/pages/wishlist.css";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface WishlistShareItem {
  id: string;
  name: string;
  price: number;
}

function generateShareUrl(items: WishlistShareItem[]): string {
  const data = items.map((i) => ({ id: i.id, name: i.name, price: i.price }));
  const encoded = btoa(encodeURIComponent(JSON.stringify(data)));
  return `${window.location.origin}/wishlist/share?items=${encoded}`;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function WishlistPage() {
  const { wishlistItems, wishlistCount, removeFromWishlist, clearWishlist } = useWishlist();
  const { addToCart } = useCart();
  const [shareToastVisible, setShareToastVisible] = useState(false);

  const handleShareWishlist = async () => {
    const url = generateShareUrl(
      wishlistItems.map((i) => ({ id: i.id, name: i.name, price: i.price }))
    );
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard write failed silently — link is still generated
    }
    setShareToastVisible(true);
    setTimeout(() => setShareToastVisible(false), 2000);
  };

  const handleAddToCart = (itemId: string) => {
    const item = wishlistItems.find((w) => w.id === itemId);
    if (!item) return;
    addToCart({
      id: item.id,
      name: item.name,
      price: item.price,
      image: item.image,
      subtitle: item.subtitle,
      qty: 1,
    });
    removeFromWishlist(item.id);
  };

  const calcDiscount = (price: number, oldPrice?: number): number | null => {
    if (!oldPrice || oldPrice <= price) return null;
    return Math.round(((oldPrice - price) / oldPrice) * 100);
  };

  return (
    <main className="wishlist-page">
      {/* Header */}
      <div className="wishlist-header">
        <div className="wishlist-title-group">
          <h1 className="wishlist-title">My Wishlist</h1>
          {wishlistCount > 0 && (
            <span className="wishlist-count">{wishlistCount}</span>
          )}
        </div>
        <div className="wishlist-header-actions">
          {wishlistCount > 0 && (
            <button className="btn-clear-all" onClick={clearWishlist}>
              Clear All
            </button>
          )}
          {wishlistCount > 0 && (
            <button
              className="wishlist-share-btn"
              onClick={handleShareWishlist}
              aria-label="Share wishlist — copies link to clipboard"
            >
              Share Wishlist 🔗
            </button>
          )}
          <Link href="/collections" className="btn-continue-shopping">
            Continue Shopping
          </Link>
        </div>
      </div>

      {/* Empty State */}
      {wishlistCount === 0 ? (
        <div className="wishlist-empty">
          <div className="empty-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </div>
          <h2 className="empty-heading">Your wishlist is empty</h2>
          <p className="empty-subtext">
            Save your favourite pieces and come back to them anytime.
          </p>
          <Link href="/collections" className="btn-start-shopping">
            Start Shopping
          </Link>
        </div>
      ) : (
        /* Wishlist Grid */
        <div className="wishlist-grid">
          {wishlistItems.map((item) => {
            const discount = calcDiscount(item.price, item.oldPrice);
            return (
              <div key={item.id} className="wishlist-card">
                {/* Discount badge */}
                {discount !== null && (
                  <span className="discount-badge">-{discount}%</span>
                )}

                {/* Product Image */}
                <div className="wishlist-card-image">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    style={{ objectFit: "cover" }}
                  />
                </div>

                {/* Product Info */}
                <div className="wishlist-info">
                  {item.category && (
                    <span className="wishlist-category">{item.category}</span>
                  )}
                  <h3 className="wishlist-item-name">{item.name}</h3>
                  {item.subtitle && (
                    <p className="wishlist-item-subtitle">{item.subtitle}</p>
                  )}
                  <div className="wishlist-price-row">
                    <span className="wishlist-price">
                      &#8377;{item.price.toLocaleString("en-IN")}
                    </span>
                    {item.oldPrice && item.oldPrice > item.price && (
                      <span className="wishlist-old-price">
                        &#8377;{item.oldPrice.toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="wishlist-actions">
                  <button
                    className="btn-add-cart"
                    onClick={() => handleAddToCart(item.id)}
                  >
                    Add to Cart
                  </button>
                  <button
                    className="btn-remove"
                    aria-label="Remove from wishlist"
                    onClick={() => removeFromWishlist(item.id)}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      width="18"
                      height="18"
                      aria-hidden="true"
                    >
                      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Share toast */}
      {shareToastVisible && (
        <div className="wishlist-share-toast" role="status" aria-live="polite">
          Link copied! Share with friends 💛
        </div>
      )}
    </main>
  );
}
