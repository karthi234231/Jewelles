"use client";

import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useRef, useState, useEffect } from "react";
import styles from "@/styles/product/ProductPage.module.css";
import ProductCard from "@/components/product/ProductCard";
import ReviewSection from "@/components/product/ReviewSection";
import AuthenticityBadges from "@/components/product/AuthenticityBadges";
import StockUrgency from "@/components/product/StockUrgency";
import PincodeChecker from "@/components/product/PincodeChecker";
import RecentlyViewedBar from "@/components/product/RecentlyViewedBar";
import useRecentlyViewed from "@/hooks/useRecentlyViewed";

interface Product {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  oldPrice?: number;
  description?: string;
  images: string[];
  category?: string;
}

interface ProductPageProps {
  product: Product;
  relatedProducts?: Product[];
}

const ACCORDION_ITEMS = [
  { key: "details", label: "Product Details" },
  { key: "care", label: "Care Instructions" },
  { key: "shipping", label: "Shipping & Returns" },
] as const;

type AccordionKey = (typeof ACCORDION_ITEMS)[number]["key"];

export default function ProductPage({ product, relatedProducts }: ProductPageProps) {
  const { addToCart } = useCart();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const { addToRecentlyViewed } = useRecentlyViewed();

  const containerRef = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Track this product as viewed
  useEffect(() => {
    addToRecentlyViewed(product.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);
  const [notification, setNotification] = useState<string | null>(null);
  const [giftWrap, setGiftWrap] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<AccordionKey | null>(null);

  // Discount calculation
  const hasDiscount = product.oldPrice !== undefined && product.oldPrice > product.price;
  const discount =
    hasDiscount && product.oldPrice
      ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
      : 0;
  const savings =
    hasDiscount && product.oldPrice ? product.oldPrice - product.price : 0;

  const wishlisted = isInWishlist(product.id);

  const handleScroll = () => {
    if (!containerRef.current) return;
    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;
    const index = Math.round(scrollLeft / width);
    setCurrentIndex(index);
  };

  const scrollToImage = (index: number) => {
    if (!containerRef.current) return;
    containerRef.current.scrollTo({
      left: index * containerRef.current.clientWidth,
      behavior: "smooth",
    });
    setCurrentIndex(index);
  };

  const showNotification = (message: string) => {
    setNotification(message);
    setTimeout(() => setNotification(null), 1500);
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

  const handleWishlist = () => {
    if (wishlisted) {
      removeFromWishlist(product.id);
      showNotification("Removed from wishlist");
    } else {
      addToWishlist({
        id: product.id,
        name: product.name,
        price: product.price,
        oldPrice: product.oldPrice,
        image: product.images[0] || "",
        subtitle: product.subtitle,
        category: product.category,
      });
      showNotification("Added to wishlist!");
    }
  };

  const handleBuyNow = () => {
    const phone = "9553627999";
    const total = product.price + (giftWrap ? 50 : 0);
    const msg =
      `Hi! I'd like to buy:\n*${product.name}*\nPrice: ₹${product.price}` +
      (giftWrap ? "\n🎁 With Gift Wrap (+₹50)" : "") +
      `\nTotal: ₹${total}\n\nPlease confirm availability.`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const handleShare = async () => {
    const shareData = {
      title: product.name,
      text: `Check out ${product.name} at JoJewells!`,
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // user cancelled or error — silent
      }
    } else {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showNotification("Link copied!");
      } catch {
        showNotification("Could not copy — please copy the URL manually.");
      }
    }
  };

  const handleAskQuestion = () => {
    window.open(
      `https://wa.me/9553627999?text=${encodeURIComponent(
        "Hi! I have a question about " + product.name
      )}`,
      "_blank"
    );
  };

  const toggleAccordion = (key: AccordionKey) => {
    setOpenAccordion((prev) => (prev === key ? null : key));
  };

  const accordionContent: Record<AccordionKey, string> = {
    details:
      [product.subtitle, product.description].filter(Boolean).join("\n\n") ||
      "No additional details available.",
    care: "Store in a cool, dry place. Avoid contact with water and chemicals. Clean with soft cloth.",
    shipping:
      "Free delivery above ₹999. Standard delivery in 3-5 business days. 7-day easy returns.",
  };

  const hasRelated = relatedProducts && relatedProducts.length > 0;

  return (
    <div className={styles.page}>
      {/* Toast notification */}
      {notification && <div className={styles.notification}>{notification}</div>}

      {/* 2-col on desktop, stack on mobile */}
      <div className={styles.layout}>

        {/* LEFT: Gallery */}
        <div className={styles.gallery}>
          <div
            ref={containerRef}
            onScroll={handleScroll}
            className={styles.scrollContainer}
          >
            {product.images.map((img, i) => (
              <div key={i} className={styles.imageWrapper}>
                <img
                  src={img}
                  alt={`${product.name} - image ${i + 1}`}
                  className={styles.image}
                />
              </div>
            ))}
          </div>

          {/* Image counter badge */}
          <div className={styles.counter}>
            {Math.min(currentIndex + 1, product.images.length)} / {product.images.length}
          </div>

          {/* Desktop thumbnail strip (hidden on mobile via CSS) */}
          {product.images.length > 1 && (
            <div className={styles.thumbStrip}>
              {product.images.map((img, i) => (
                <img
                  key={i}
                  src={img}
                  alt={`Thumbnail ${i + 1}`}
                  className={`${styles.thumbImg}${
                    i === currentIndex ? " " + styles.activeThumb : ""
                  }`}
                  onClick={() => scrollToImage(i)}
                />
              ))}
            </div>
          )}

          {/* Mobile dot indicators (hidden on desktop via CSS) */}
          {product.images.length > 1 && (
            <div className={styles.thumbnailDots}>
              {product.images.map((_, i) => (
                <button
                  key={i}
                  aria-label={`Go to image ${i + 1}`}
                  onClick={() => scrollToImage(i)}
                  className={`${styles.dot}${
                    i === currentIndex ? " " + styles.activeDot : ""
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Product Info */}
        <section className={styles.info}>
          {/* Badges */}
          <div className={styles.badgeRow}>
            {hasDiscount && discount > 0 && (
              <span className={styles.discountBadge}>{discount}% OFF</span>
            )}
            <span className={styles.stockBadge}>Only 4 left!</span>
          </div>

          {/* Social proof & stock urgency */}
          <StockUrgency productId={product.id} price={product.price} />

          {/* Price */}
          <div className={styles.priceRow}>
            {hasDiscount && product.oldPrice && (
              <span className={styles.oldPrice}>
                ₹{product.oldPrice.toLocaleString("en-IN")}
              </span>
            )}
            <span className={styles.price}>
              ₹{product.price.toLocaleString("en-IN")}
            </span>
            {hasDiscount && savings > 0 && (
              <span className={styles.savings}>
                Save ₹{savings.toLocaleString("en-IN")}
              </span>
            )}
          </div>
          <p className={styles.tax}>MRP incl. of all taxes</p>

          {/* Trust & authenticity badges */}
          <AuthenticityBadges category={product.category} price={product.price} />

          {/* Title + Wishlist */}
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{product.name}</h1>
            <button
              className={styles.wishlistBtn}
              onClick={handleWishlist}
              aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
            >
              {wishlisted ? "❤️" : "🤍"}
            </button>
          </div>
          {product.subtitle && (
            <p className={styles.subtitle}>{product.subtitle}</p>
          )}

          {/* Share */}
          <button className={styles.shareBtn} onClick={handleShare}>
            <span>&#8599;</span> Share
          </button>

          {/* Desktop action buttons (hidden on mobile via CSS) */}
          <div className={styles.desktopActions}>
            <div className={styles.giftDesktop}>
              <input
                type="checkbox"
                id="gift-desktop"
                checked={giftWrap}
                onChange={(e) => setGiftWrap(e.target.checked)}
              />
              <label htmlFor="gift-desktop">
                Is this a <strong>Gift?</strong> 🎁 Add gift wrap for ₹50
              </label>
            </div>
            <button className={styles.btnBuyDesktop} onClick={handleBuyNow}>
              💬 Buy Now via WhatsApp
            </button>
            <button className={styles.btnCartDesktop} onClick={handleAddToCart}>
              Add To Cart
            </button>
          </div>

          {/* Delivery pincode checker */}
          <PincodeChecker productId={product.id} />

          {/* Accordion */}
          <div className={styles.accordion}>
            {ACCORDION_ITEMS.map(({ key, label }) => (
              <div key={key} className={styles.accordionItem}>
                <button
                  className={styles.accordionHeader}
                  onClick={() => toggleAccordion(key)}
                  aria-expanded={openAccordion === key}
                >
                  {label}
                  <span>{openAccordion === key ? "▲" : "▼"}</span>
                </button>
                {openAccordion === key && (
                  <div className={styles.accordionBody}>
                    {accordionContent[key]}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Ask on WhatsApp */}
          <button className={styles.askBtn} onClick={handleAskQuestion}>
            💬 Ask a Question on WhatsApp
          </button>
        </section>
      </div>

      {/* FULL WIDTH sections below the 2-col grid */}
      {hasRelated && (
        <section className={styles.relatedSection}>
          <h3 className={styles.relatedTitle}>You May Also Like</h3>
          <div className={styles.relatedScroll}>
            {relatedProducts!.slice(0, 4).map((p) => (
              <div key={p.id} className={styles.relatedItem}>
                <ProductCard
                  product={p}
                  onAddToCart={(msg) => showNotification(msg)}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <RecentlyViewedBar excludeId={product.id} />
      <ReviewSection productId={product.id} productName={product.name} />

      {/* Mobile-only fixed bottom bar (hidden on desktop via CSS) */}
      <div className={styles.bar}>
        <div className={styles.gift}>
          <input
            type="checkbox"
            id="gift"
            checked={giftWrap}
            onChange={(e) => setGiftWrap(e.target.checked)}
          />
          <label htmlFor="gift">
            Is this a <b>Gift?</b> 🎁 Wrap it for ₹50
          </label>
        </div>
        <div className={styles.actions}>
          <button className={styles.buy} onClick={handleBuyNow}>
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
