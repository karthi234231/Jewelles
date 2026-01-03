// "use client";

// import { createContext, useContext, useState, ReactNode, useMemo } from "react";

// export interface CartItem {
//     id: string;
//     name: string;
//     price: number;
//     image: string;
//     subtitle?: string;
//     qty: number;
//     giftWrap?: boolean;
// }

// interface CartContextType {
//     cartItems: CartItem[];
//     cartCount: number;
//     addToCart: (item: CartItem) => void;
//     updateQty: (id: string, qty: number) => void;
//     removeFromCart: (id: string) => void;
//     clearCart: () => void;
// }

// const CartContext = createContext<CartContextType | null>(null);

// export const CartProvider = ({ children }: { children: ReactNode }) => {
//     const [cartItems, setCartItems] = useState<CartItem[]>([]);

//     const addToCart = (item: CartItem) => {
//         setCartItems((prev) => {
//             const exists = prev.find((p) => p.id === item.id);
//             if (exists) {
//                 return prev.map((p) =>
//                     p.id === item.id ? { ...p, qty: p.qty + 1 } : p
//                 );
//             }
//             return [...prev, item];
//         });
//     };

//     const updateQty = (id: string, qty: number) => {
//         setCartItems((prev) =>
//             prev.map((item) =>
//                 item.id === id ? { ...item, qty: Math.max(1, qty) } : item
//             )
//         );
//     };

//     const removeFromCart = (id: string) => {
//         setCartItems((prev) => prev.filter((item) => item.id !== id));
//     };

//     const clearCart = () => setCartItems([]);

//     const cartCount = useMemo(
//         () => cartItems.reduce((sum, item) => sum + item.qty, 0),
//         [cartItems]
//     );

//     return (
//         <CartContext.Provider
//             value={{
//                 cartItems,
//                 cartCount,
//                 addToCart,
//                 updateQty,
//                 removeFromCart,
//                 clearCart,
//             }}
//         >
//             {children}
//         </CartContext.Provider>
//     );
// };

// export const useCart = () => {
//     const ctx = useContext(CartContext);
//     if (!ctx) throw new Error("useCart must be used within CartProvider");
//     return ctx;
// };

"use client";

import { createContext, useContext, useState, ReactNode, useMemo } from "react";

export interface CartItem {
    id: string;
    name: string;
    price: number;
    image: string;
    subtitle?: string;
    qty: number;
    giftWrap?: boolean;
}

interface CartContextType {
    cartItems: CartItem[];
    cartCount: number;
    addToCart: (item: CartItem) => void;
    updateQty: (id: string, qty: number) => void;
    updateGiftWrap: (id: string, value: boolean) => void;
    removeFromCart: (id: string) => void;
    clearCart: () => void;
}

const CartContext = createContext<CartContextType | null>(null);

export const CartProvider = ({ children }: { children: ReactNode }) => {
    const [cartItems, setCartItems] = useState<CartItem[]>([]);

    const addToCart = (item: CartItem) => {
        setCartItems((prev) => {
            const exists = prev.find((p) => p.id === item.id);
            if (exists) {
                return prev.map((p) =>
                    p.id === item.id ? { ...p, qty: p.qty + 1 } : p
                );
            }
            return [...prev, item];
        });
    };

    const updateQty = (id: string, qty: number) => {
        setCartItems((prev) =>
            prev.map((item) =>
                item.id === id ? { ...item, qty: Math.max(1, qty) } : item
            )
        );
    };

    // ✅ ADD THIS FUNCTION
    const updateGiftWrap = (id: string, value: boolean) => {
        setCartItems((prev) =>
            prev.map((item) =>
                item.id === id
                    ? { ...item, giftWrap: value }
                    : item
            )
        );
    };

    const removeFromCart = (id: string) => {
        setCartItems((prev) => prev.filter((item) => item.id !== id));
    };

    const clearCart = () => setCartItems([]);

    const cartCount = useMemo(
        () => cartItems.reduce((sum, item) => sum + item.qty, 0),
        [cartItems]
    );

    return (
        <CartContext.Provider
            value={{
                cartItems,
                cartCount,
                addToCart,
                updateQty,
                updateGiftWrap,
                removeFromCart,
                clearCart,
            }}
        >
            {children}
        </CartContext.Provider>
    );
};

export const useCart = () => {
    const ctx = useContext(CartContext);
    if (!ctx) throw new Error("useCart must be used within CartProvider");
    return ctx;
};
