"use client";

import Link from "next/link";
import Image from "next/image";
import useRecentlyViewed from "@/hooks/useRecentlyViewed";
import allProducts from "@/app/utils/products.json";

interface Product {
  id: string;
  name: string;
  price: number;
  images: string[];
}

interface RecentlyViewedBarProps {
  /** Exclude the current product from the bar (pass on product detail pages) */
  excludeId?: string;
}

export default function RecentlyViewedBar({ excludeId }: RecentlyViewedBarProps) {
  const { recentIds } = useRecentlyViewed();

  const items = recentIds
    .filter((id) => id !== excludeId)
    .map((id) => (allProducts as Product[]).find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 10);

  if (items.length < 2) return null;

  return (
    <section aria-label="Recently viewed" style={{ margin: "24px 0 8px" }}>
      <h2
        style={{
          fontFamily: "Playfair Display, serif",
          fontSize: "15px",
          fontWeight: 700,
          color: "#1a1a1a",
          marginBottom: "12px",
          paddingLeft: "16px",
          letterSpacing: "0.02em",
        }}
      >
        Recently Viewed
      </h2>

      <div
        style={{
          display: "flex",
          gap: "12px",
          overflowX: "auto",
          paddingLeft: "16px",
          paddingRight: "16px",
          paddingBottom: "8px",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
        className="no-scrollbar"
      >
        {items.map((product) => (
          <Link
            key={product.id}
            href={`/product/${product.id}`}
            style={{ textDecoration: "none", flexShrink: 0 }}
          >
            <div
              style={{
                width: "110px",
                borderRadius: "10px",
                overflow: "hidden",
                background: "#fff",
                border: "1px solid #ede8df",
                transition: "box-shadow 0.18s, transform 0.18s",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 16px rgba(0,0,0,0.1)";
                (e.currentTarget as HTMLDivElement).style.transform = "translateY(-2px)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
                (e.currentTarget as HTMLDivElement).style.transform = "none";
              }}
            >
              <div style={{ position: "relative", width: "110px", height: "110px", background: "#f8f6ed" }}>
                <Image
                  src={product.images[0]}
                  alt={product.name}
                  fill
                  sizes="96px"
                  style={{ objectFit: "cover" }}
                  unoptimized
                />
              </div>
              <div style={{ padding: "6px 8px 8px" }}>
                <p
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "#1a1a1a",
                    lineHeight: 1.3,
                    overflow: "hidden",
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    marginBottom: "3px",
                  }}
                >
                  {product.name}
                </p>
                <p style={{ fontSize: "11px", color: "#832729", fontWeight: 700 }}>
                  ₹{product.price.toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
