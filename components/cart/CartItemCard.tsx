"use client";

import { useCart, CartItem } from "@/context/CartContext";
import styles from "@/styles/cart/CartItemCard.module.css";

export default function CartItemCard(item: CartItem) {
    const { updateQty, removeFromCart } = useCart();

    const increaseQty = () => {
        updateQty(item.id, item.qty + 1);
    };

    const decreaseQty = () => {
        if (item.qty > 1) updateQty(item.id, item.qty - 1);
    };

    // Fallback image if none is provided
    const imageSrc = item.image && item.image.trim() !== ""
        ? item.image
        : "/images/fallback.png"; // <-- make sure this exists in /public/images/

    return (
        <div className={styles.card}>
            {/* Product Image */}
            {imageSrc && (
                <img
                    src={imageSrc}
                    alt={item.name || "Product"}
                    className={styles.image}
                    loading="lazy"
                />
            )}

            {/* Content */}
            <div className={styles.content}>
                <div>
                    <h2 className={styles.title}>{item.name}</h2>
                    {item.subtitle && (
                        <p className={styles.subtitle}>{item.subtitle}</p>
                    )}
                    <p className={styles.price}>₹{item.price}</p>
                </div>

                {/* Footer */}
                <div className={styles.footer}>
                    {/* Quantity Controls */}
                    <div className={styles.qty}>
                        <button onClick={decreaseQty} aria-label="Decrease quantity">
                            −
                        </button>
                        <span>{item.qty}</span>
                        <button onClick={increaseQty} aria-label="Increase quantity">
                            +
                        </button>
                    </div>

                    {/* Remove */}
                    <button
                        className={styles.remove}
                        onClick={() => removeFromCart(item.id)}
                        aria-label="Remove item"
                    >
                        🗑️
                    </button>
                </div>
            </div>
        </div>
    );
}
