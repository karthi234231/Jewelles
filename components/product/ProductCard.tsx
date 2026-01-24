"use client";
import styles from "@/styles/product/ProductPage.module.css";
import { useCart } from "@/context/CartContext";

interface ProductCardProps {
  product: any;
  onAddToCart?: (message: string) => void; // new optional callback
}

export default function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const { addToCart } = useCart();

  const handleAddToCart = () => {
    addToCart({
      id: product.id,
      name: product.name,
      price: product.price,
      qty: 1,
      image: product.images[0] || "",
      subtitle: product.subtitle || "",
    });

    // trigger notification if parent provided callback
    if (onAddToCart) {
      onAddToCart(`${product.name} added to cart!`);
    }
  };

  return (
    <a
      href={`/product/${product.id}`}
      style={{
        textDecoration: "none",
        color: "inherit",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        padding: "16px",
        borderRadius: "12px",
        backgroundColor: "#fff",
        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        transition: "transform 0.2s ease, box-shadow 0.2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "translateY(-4px)";
        e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "none";
        e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
      }}
    >
      {/* Image */}
      <div
        style={{
          position: "relative",
          aspectRatio: "4/5",
          overflow: "hidden",
          borderRadius: "10px",
          backgroundColor: "#eee",
        }}
      >
        <img
          src={product.images[0]}
          alt={product.name}
          style={{
            height: "100%",
            width: "100%",
            objectFit: "cover",
          }}
        />
      </div>

      {/* Info */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <h3
          style={{
            fontSize: "16px",
            fontWeight: "600",
            margin: 0,
            color: "#222",
            lineHeight: "1.4",
          }}
        >
          {product.name}
        </h3>
        <p
          style={{
            fontSize: "15px",
            fontWeight: "500",
            color: "#007b5e",
            margin: 0,
          }}
        >
          <span>₹</span>
          {product.price}
        </p>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: "10px", marginTop: "auto" }}>
        <button
          style={{
            flex: 1,
            padding: "8px 12px",
            border: "1px solid #007bff",
            borderRadius: "6px",
            backgroundColor: "#fff",
            color: "#007bff",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: "500",
            transition: "background-color 0.2s ease, color 0.2s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = "#007bff";
            e.currentTarget.style.color = "#fff";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = "#fff";
            e.currentTarget.style.color = "#007bff";
          }}
        >
          View Details
        </button>
        <button
          className={styles.cart}
          onClick={handleAddToCart}
          style={{
            flex: 1,
            padding: "8px 12px",
            border: "none",
            borderRadius: "6px",
            backgroundColor: "#3E4F61",
            color: "#fff",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: "500",
            transition: "background-color 0.2s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = "#111827";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = "#3E4F61";
          }}
        >
          Add to Cart
        </button>
      </div>
    </a>
  );
}
