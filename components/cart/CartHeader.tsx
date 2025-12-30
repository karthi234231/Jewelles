"use client";

import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";
import styles from "@/styles/cart/CartHeader.module.css";

export default function CartHeader() {
    const router = useRouter();
    const { clearCart } = useCart();

    return (
        <header className={styles.header}>
            <button
                onClick={() => router.back()}
                className={styles.back}
                aria-label="Go back"
            >
                ←
            </button>

            <h1 className={styles.title}>Your Cart</h1>

            <button
                onClick={clearCart}
                className={styles.clear}
                aria-label="Clear cart"
            >
                Clear Cart
            </button>
        </header>
    );
}
