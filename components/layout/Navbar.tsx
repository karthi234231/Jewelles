"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import SearchIcon from "@mui/icons-material/Search";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import "@/styles/navbar.css";
import { useCart } from "@/context/CartContext";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const SearchModal = dynamic(() => import("@/components/common/SearchModal"), {
    ssr: false,
});

export default function Navbar() {
    const { cartCount } = useCart();

    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [ready, setReady] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);

    // PWA install prompt
    useEffect(() => {
        const handler = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
            setReady(true);
        };
        window.addEventListener("beforeinstallprompt", handler);
        return () => window.removeEventListener("beforeinstallprompt", handler);
    }, []);

    // Scroll shrink effect
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 50);
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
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
        <>
            <header role="banner" className={`navbar${scrolled ? " scrolled" : ""}`}>
                <div className="navbar-inner">

                    {/* Left — Brand Logo */}
                    <Link href="/" className="navbar-logo" aria-label="Go to Home — JOJEWELLS">
                        JO<span>JEWELLS</span>
                    </Link>

                    {/* Right — Actions */}
                    <nav aria-label="Main navigation">
                        <div className="nav-actions">

                            {/* PWA install dot (subtle, only shown when available) */}
                            {ready && (
                                <button
                                    className="nav-icon"
                                    onClick={handleAddToHome}
                                    aria-label="Install JOJEWELLS app to home screen"
                                    title="Install app"
                                    type="button"
                                >
                                    <span className="pwa-dot" aria-hidden="true" />
                                </button>
                            )}

                            {/* Search */}
                            <button
                                className="nav-icon"
                                onClick={() => setIsSearchOpen(true)}
                                aria-label="Open search"
                                type="button"
                            >
                                <SearchIcon fontSize="medium" aria-hidden="true" />
                            </button>

                            {/* Cart */}
                            <Link
                                href="/cart"
                                className="nav-icon"
                                aria-label={`Go to Cart${cartCount > 0 ? `, ${cartCount} item${cartCount > 1 ? "s" : ""}` : ""}`}
                            >
                                <ShoppingBagOutlinedIcon fontSize="medium" aria-hidden="true" />
                                {cartCount > 0 && (
                                    <span className="cart-badge" aria-hidden="true">{cartCount}</span>
                                )}
                            </Link>

                        </div>
                    </nav>
                </div>
            </header>

            {/* Search Modal */}
            <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
        </>
    );
}
