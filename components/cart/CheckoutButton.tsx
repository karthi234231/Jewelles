
"use client";
import React from "react";
import styles from "@/styles/cart/CheckoutButton.module.css";

interface CheckoutButtonProps {
    onClick?: () => void;
}

const CheckoutButton: React.FC<CheckoutButtonProps> = ({ onClick }) => {
    return (
        <div className={styles.wrapper}>
            <button
                onClick={onClick}
                className={styles.button}
            >
                Proceed to Checkout
            </button>
        </div>
    );
};

export default CheckoutButton;
