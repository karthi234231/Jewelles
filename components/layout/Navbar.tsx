"use client";

import { useEffect, useState } from "react";
import MenuIcon from "@mui/icons-material/Menu";
import StorefrontIcon from "@mui/icons-material/Storefront";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import "@/styles/navbar.css";
import Link from "next/link";

export default function Navbar() {
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
    const [ready, setReady] = useState(false); // PWA install ready

    useEffect(() => {
        const handler = (e: any) => {
            e.preventDefault();
            setDeferredPrompt(e);
            setReady(true); // mark as ready immediately
        };

        window.addEventListener("beforeinstallprompt", handler);
        return () => window.removeEventListener("beforeinstallprompt", handler);
    }, []);

    const handleAddToHome = () => {
        if (!deferredPrompt) return; // do nothing if not ready
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult: any) => {
            console.log(choiceResult.outcome); // accepted / dismissed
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
                    {/* Storefront icon triggers Add to Home */}
                    <button
                        className="nav-icon relative"
                        onClick={handleAddToHome}
                        disabled={!ready} // disable until ready
                        title={!ready ? "Preparing install..." : "Add to Home Screen"}
                    >
                        <StorefrontIcon fontSize="large" />
                        {/* Optional small badge when ready */}
                        {ready && (
                            <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-pulse"></span>
                        )}
                    </button>

                    <button className="nav-icon"><FavoriteBorderIcon fontSize="large" /></button>
                    <button className="nav-icon"><PersonOutlineIcon fontSize="large" /></button>
                    <button className="nav-icon"><ShoppingBagIcon fontSize="large" /></button>
                </div>

            </div>
        </header>
    );
}
