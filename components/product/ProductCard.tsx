"use client";

import { memo, useContext } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { WishlistContext } from "@/context/WishlistContext";
import styles from "@/styles/product/ProductCard.module.css";

interface Product {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  images: string[];
  subtitle?: string;
  category?: string;
}

interface ProductCardProps {
  product: Product;
  onAddToCart?: (message: string) => void;
}

function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const { addToCart } = useCart();

  // Safely consume WishlistContext — useContext returns null when provider is absent,
  // avoiding any hook-rules violation while still supporting optional provider presence.
  const wishlistCtx = useContext(WishlistContext);
  const isWishlisted = wishlistCtx ? wishlistCtx.isInWishlist(product.id) : false;

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!wishlistCtx) return;
    if (isWishlisted) {
      wishlistCtx.removeFromWishlist(product.id);
    } else {
      wishlistCtx.addToWishlist({
        id: product.id,
        name: product.name,
        price: product.price,
        oldPrice: product.oldPrice,
        image: product.images[0] || "",
        subtitle: product.subtitle,
        category: product.category,
      });
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      qty: 1,
      image: product.images[0] || "",
      subtitle: product.subtitle || "",
    });
    if (onAddToCart) onAddToCart(`${product.name} added to cart!`);
  };

  // Discount calculation
  const hasDiscount =
    product.oldPrice !== undefined &&
    product.oldPrice > product.price;
  const discountPercent =
    hasDiscount && product.oldPrice
      ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
      : 0;
  const savings =
    hasDiscount && product.oldPrice
      ? product.oldPrice - product.price
      : 0;

  const altText = product.subtitle
    ? `${product.name} - ${product.subtitle}`
    : product.name;

  return (
    <Link href={`/product/${product.id}`} className={styles.card} aria-label={product.name}>
      {/* Image section */}
      <div className={styles.imageWrapper}>
        <Image
          src={product.images[0] || ""}
          alt={altText}
          className={styles.image}
          fill
        />

        {/* Discount badge */}
        {hasDiscount && discountPercent > 0 && (
          <span className={styles.discountBadge} aria-hidden="true">{discountPercent}% OFF</span>
        )}

        {/* Wishlist heart button */}
        <button
          className={styles.wishlistBtn}
          onClick={handleWishlist}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          title={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          type="button"
        >
          <span aria-hidden="true">{isWishlisted ? "❤️" : "🤍"}</span>
        </button>
      </div>

      {/* Card body */}
      <div className={styles.body}>
        <h3 className={styles.name}>{product.name}</h3>

        {product.subtitle && (
          <p className={styles.subtitle}>{product.subtitle}</p>
        )}

        <div className={styles.priceRow}>
          <span className={styles.price}>₹{product.price.toLocaleString("en-IN")}</span>
          {hasDiscount && product.oldPrice && (
            <>
              <span className={styles.oldPrice}>
                ₹{product.oldPrice.toLocaleString("en-IN")}
              </span>
              {savings > 0 && (
                <span className={styles.savings}>Save ₹{savings.toLocaleString("en-IN")}</span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className={styles.actions}>
        <Link
          href={`/product/${product.id}`}
          className={styles.btnView}
          onClick={(e) => e.stopPropagation()}
          aria-label={`View details for ${product.name}`}
        >
          View Details
        </Link>
        <button
          className={styles.btnCart}
          onClick={handleAddToCart}
          type="button"
          aria-label={`Add ${product.name} to cart`}
        >
          Add to Cart
        </button>
      </div>
    </Link>
  );
}

export default memo(ProductCard);
