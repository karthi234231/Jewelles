"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import "@/styles/navbar.css";
import { useCart } from "@/context/CartContext";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function Navbar() {
    const { cartCount } = useCart();

    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [ready, setReady] = useState(false);
    const [scrolled, setScrolled] = useState(false);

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
                    <Link href="/" className="navbar-logo" aria-label="Go to Home — Jewelles">
                        Je<span>welles</span>
                    </Link>

                    {/* Right — Actions */}
                    <nav aria-label="Main navigation">
                        <div className="nav-actions">

                            {/* PWA install — shown only when browser exposes install prompt */}
                            {ready && (
                                <button
                                    className="nav-icon nav-install"
                                    onClick={handleAddToHome}
                                    aria-label="Install Jewelles app to home screen"
                                    title="Add to home screen"
                                    type="button"
                                >
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                                        <line x1="12" y1="7" x2="12" y2="13" />
                                        <polyline points="9 11 12 14 15 11" />
                                        <line x1="9" y1="17" x2="15" y2="17" strokeWidth="1.4" opacity="0.7" />
                                    </svg>
                                    <span className="nav-install-badge" aria-hidden="true">Install</span>
                                </button>
                            )}

                            {/* Try-On — working feature, "Coming Soon" badge for AR upgrade */}
                            <Link
                                href="/try-on"
                                className="nav-icon nav-tryon"
                                aria-label="Virtual Try-On"
                                title="Virtual Try-On"
                            >
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                    <circle cx="12" cy="13" r="4" />
                                    <path d="M12 9v1M9.17 10.17l.71.71M8 13h1M9.17 15.83l.71-.71M12 17v-1M14.83 15.83l-.71-.71M16 13h-1M14.83 10.17l-.71.71" strokeWidth="1.2" opacity="0.7"/>
                                </svg>
                                <span className="nav-coming-soon" aria-hidden="true">Soon</span>
                            </Link>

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
        </>
    );
}
