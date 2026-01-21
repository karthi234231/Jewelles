"use client";
import CartHeader from "@/components/cart/CartHeader";
import CartItemCard from "@/components/cart/CartItemCard";
import OrderSummary from "@/components/cart/OrderSummary";
import CheckoutButton from "@/components/cart/CheckoutButton";
import { useCart } from "@/context/CartContext";

export default function CartPage() {
    const { cartItems } = useCart();

    const handleCheckoutClick = () => {
        // --- CONFIGURATION ---
        const phoneNumber = "9553627999"; // Your WhatsApp number with Country Code
        const storeName = "JOJEWELLS";

        // --- CALCULATIONS (Matching your OrderSummary logic) ---
        const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);
        const giftWrapTotal = cartItems.reduce((sum, item) => item.giftWrap ? sum + 50 * item.qty : sum, 0);
        const tax = Math.round((subtotal + giftWrapTotal) * 0.05);
        const shipping = cartItems.length ? 50 : 0;
        const total = subtotal + giftWrapTotal + tax + shipping;

        // --- MESSAGE BUILDING ---
        let message = `*✨ NEW ORDER - ${storeName} ✨*\n`;
        message += `--------------------------------\n\n`;

        // Loop through items
        cartItems.forEach((item, index) => {
            message += `*${index + 1}. ${item.name.toUpperCase()}*\n`;
            if (item.subtitle) message += `_${item.subtitle}_\n`;
            message += `Qty: ${item.qty}\n`;
            message += `Price: ₹${item.price * item.qty}\n`;
            if (item.giftWrap) message += `🎁 Gift Wrapped (+₹50)\n`;
            
            // Generate link (Ensure your routes match /product/id or /shop/id)
            message += `🔗 View: ${window.location.origin}/products/${item.id}\n\n`;
        });

        message += `--------------------------------\n`;
        message += `Subtotal: ₹${subtotal}\n`;
        if (giftWrapTotal > 0) message += `Gift Wrap: ₹${giftWrapTotal}\n`;
        message += `Tax (5%): ₹${tax}\n`;
        message += `Shipping: ₹${shipping}\n`;
        message += `*TOTAL PAYABLE: ₹${total}*\n`;
        message += `--------------------------------\n\n`;
        message += `Please confirm my order and provide payment details.`;

        // --- REDIRECT ---
        const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
        window.open(whatsappUrl, "_blank");
    };

    return (
        <div className="min-h-screen bg-gray-50 pb-24">
            <CartHeader />

            <main className="container mx-auto px-4 mt-4 flex flex-col md:flex-row gap-6">
                <div className="flex-1">
                    {cartItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20">
                             <p className="text-gray-500 text-lg">Your cart is empty</p>
                        </div>
                    ) : (
                        cartItems.map((item) => (
                            <CartItemCard key={item.id} {...item} />
                        ))
                    )}
                </div>

                {cartItems.length > 0 && <OrderSummary />}
            </main>

            {cartItems.length > 0 && (
                <CheckoutButton onClick={handleCheckoutClick} />
            )}
        </div>
    );
}