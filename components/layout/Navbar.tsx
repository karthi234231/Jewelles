"use client";

import { useEffect, useState } from "react";
import MenuIcon from "@mui/icons-material/Menu";
import StorefrontIcon from "@mui/icons-material/Storefront";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import "@/styles/navbar.css";
import Link from "next/link";
import { useCart } from "@/context/CartContext";

export default function Navbar() {
    const { cartCount } = useCart(); // 🔥 live cart count

    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        const handler = (e: any) => {
            e.preventDefault();
            setDeferredPrompt(e);
            setReady(true);
        };

        window.addEventListener("beforeinstallprompt", handler);
        return () => window.removeEventListener("beforeinstallprompt", handler);
    }, []);

    const handleAddToHome = () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(() => {
            setDeferredPrompt(null);
            setReady(false);
        });
    };

    return (
        <header className="navbar">
            <div className="navbar-inner">

                {/* Left */}
                <Link href="/" aria-label="Go to Home">
                    <button className="nav-icon">
                        <MenuIcon fontSize="large" />
                    </button>
                </Link>

                {/* Right */}
                <div className="nav-actions">

                    {/* Add to Home */}
                    <button
                        className="nav-icon relative"
                        onClick={handleAddToHome}
                        disabled={!ready}
                    >
                        <StorefrontIcon fontSize="large" />
                        {ready && (
                            <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-pulse"></span>
                        )}
                    </button>

                    {/* Profile */}
                    <button className="nav-icon">
                        <PersonOutlineIcon fontSize="large" />
                    </button>

                    {/* Cart with badge + link */}
                    <Link href="/cart" aria-label="Go to Cart">
                        <button className="nav-icon relative">
                            <ShoppingBagIcon fontSize="large" />

                            {/* 🔥 Cart Counter Badge */}
                            {cartCount > 0 && (
                                <span className="cart-badge">
                                    {cartCount}
                                </span>
                            )}
                        </button>
                    </Link>

                </div>
            </div>
        </header>
    );
}
