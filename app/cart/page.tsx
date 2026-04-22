"use client";

import { useState } from "react";
import CartHeader from "@/components/cart/CartHeader";
import CartItemCard from "@/components/cart/CartItemCard";
import OrderSummary from "@/components/cart/OrderSummary";
import CheckoutButton from "@/components/cart/CheckoutButton";
import CouponInput from "@/components/cart/CouponInput";
import EmptyCart from "@/components/cart/EmptyCart";
import { useCart } from "@/context/CartContext";

export default function CartPage() {
    const { cartItems } = useCart();

    const [appliedCode, setAppliedCode] = useState<string | null>(null);
    const [couponDiscount, setCouponDiscount] = useState(0);

    const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const giftWrapTotal = cartItems.reduce((sum, item) => (item.giftWrap ? sum + 50 * item.qty : sum), 0);
    const tax = Math.round((subtotal + giftWrapTotal) * 0.05);
    const shipping = subtotal >= 999 ? 0 : cartItems.length ? 50 : 0;
    const total = Math.max(0, subtotal + giftWrapTotal - couponDiscount + tax + shipping);

    const handleApplyCoupon = (code: string, discountAmount: number) => {
        setAppliedCode(code);
        setCouponDiscount(discountAmount);
    };

    const handleRemoveCoupon = () => {
        setAppliedCode(null);
        setCouponDiscount(0);
    };

    const handleCheckoutClick = () => {
        const phoneNumber = "9553627999";

        let message = `🛍️ *New Order — JOJEWELLS*\n\n`;
        cartItems.forEach((item, i) => {
            message += `${i + 1}. *${item.name}* × ${item.qty}\n`;
            if (item.subtitle) message += `   _${item.subtitle}_\n`;
            message += `   Price: ₹${(item.price * item.qty).toLocaleString("en-IN")}\n`;
            if (item.giftWrap) message += `   🎁 Gift Wrap (+₹${50 * item.qty})\n`;
            message += `   🔗 ${window.location.origin}/product/${item.id}\n\n`;
        });
        message += `━━━━━━━━━━━━━━━\n`;
        message += `Subtotal: ₹${subtotal.toLocaleString("en-IN")}\n`;
        if (giftWrapTotal > 0) message += `Gift Wrap: ₹${giftWrapTotal}\n`;
        if (couponDiscount > 0) message += `Discount (${appliedCode}): -₹${couponDiscount}\n`;
        message += `Tax (5%): ₹${tax}\n`;
        message += `Delivery: ${shipping === 0 ? "FREE" : "₹" + shipping}\n`;
        message += `━━━━━━━━━━━━━━━\n`;
        message += `*TOTAL: ₹${total.toLocaleString("en-IN")}*\n\n`;
        message += `Please confirm my order! 🙏`;

        const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, "_blank");
    };

    const freeShippingGap = 999 - subtotal;

    return (
        <div style={{ minHeight: "100vh", background: "#faf8f5", paddingTop: "60px", paddingBottom: "200px" }}>
            <CartHeader />

            <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "16px 16px 0" }}>
                <main className="flex flex-col md:flex-row gap-6" style={{ alignItems: "flex-start" }}>
                    {/* LEFT — cart items */}
                    <div style={{ flex: 1, minWidth: 0, width: "100%" }}>
                        {cartItems.length === 0 ? (
                            <EmptyCart />
                        ) : (
                            <>
                                {/* Free shipping banner */}
                                {freeShippingGap > 0 && (
                                    <div
                                        style={{
                                            background: "#fef9c3",
                                            border: "1px solid #fde047",
                                            borderRadius: "10px",
                                            padding: "10px 16px",
                                            marginBottom: "12px",
                                            fontSize: "13px",
                                            color: "#854d0e",
                                            fontWeight: 600,
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px",
                                        }}
                                    >
                                        🚚 Add ₹{freeShippingGap.toLocaleString("en-IN")} more for FREE delivery!
                                    </div>
                                )}

                                {cartItems.map((item) => (
                                    <CartItemCard key={item.id} {...item} />
                                ))}
                            </>
                        )}
                    </div>

                    {/* RIGHT — coupon + order summary */}
                    {cartItems.length > 0 && (
                        <div
                            style={{
                                width: "100%",
                                maxWidth: "380px",
                                flexShrink: 0,
                                position: "sticky",
                                top: "128px",
                                alignSelf: "flex-start",
                            }}
                        >
                            <CouponInput
                                subtotal={subtotal}
                                onApply={handleApplyCoupon}
                                appliedCode={appliedCode}
                                appliedDiscount={couponDiscount}
                                onRemove={handleRemoveCoupon}
                            />
                            <OrderSummary couponDiscount={couponDiscount} />
                        </div>
                    )}
                </main>

                {/* Trust strip */}
                {cartItems.length > 0 && (
                    <div
                        style={{
                            textAlign: "center",
                            fontSize: "12px",
                            color: "#666",
                            padding: "16px 16px 8px",
                            letterSpacing: "0.03em",
                        }}
                    >
                        🔒 Secure Checkout &nbsp;|&nbsp; 🚚 Fast Delivery &nbsp;|&nbsp; ✅ Authentic Products
                    </div>
                )}
            </div>

            {cartItems.length > 0 && <CheckoutButton onClick={handleCheckoutClick} />}
        </div>
    );
}
