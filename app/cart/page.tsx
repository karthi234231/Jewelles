"use client";

import { useState, useEffect } from "react";
import CartHeader from "@/components/cart/CartHeader";
import CartItemCard from "@/components/cart/CartItemCard";
import OrderSummary from "@/components/cart/OrderSummary";
import CheckoutButton from "@/components/cart/CheckoutButton";
import LoginPopup from "@/app/auth/LoginPopup";
import { useCart } from "@/context/CartContext";

export default function CartPage() {
    const { cartItems } = useCart();
    const [isLoginOpen, setIsLoginOpen] = useState(false);

    // Show login popup automatically after 5 seconds
    useEffect(() => {
        const timer = setTimeout(() => {
            setIsLoginOpen(true);
        }, 5000);

        return () => clearTimeout(timer); // Cleanup on unmount
    }, []);

    const handleCheckoutClick = () => {
        // Proceed to checkout or redirect
        console.log("Proceed to checkout");
    };

    return (
        <div className="min-h-screen bg-gray-50 pb-24">
            <CartHeader />

            <main className="container mx-auto px-4 mt-4 flex flex-col md:flex-row gap-6">
                <div className="flex-1">
                    {cartItems.length === 0 ? (
                        <p className="text-center text-gray-500 mt-10">Your cart is empty</p>
                    ) : (
                        cartItems.map((item) => <CartItemCard key={item.id} {...item} />)
                    )}
                </div>

                {cartItems.length > 0 && <OrderSummary />}
            </main>

            {cartItems.length > 0 && (
                <CheckoutButton onClick={handleCheckoutClick} />
            )}

            {/* {isLoginOpen && (
                <LoginPopup
                    open={isLoginOpen}
                    onClose={() => setIsLoginOpen(false)}
                />
            )} */}
        </div>
    );
}
