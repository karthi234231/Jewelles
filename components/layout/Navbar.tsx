"use client";

import { useEffect, useState } from "react";
import MenuIcon from "@mui/icons-material/Menu";
import StorefrontIcon from "@mui/icons-material/Storefront";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import "@/styles/navbar.css";

export default function Navbar() {
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

    useEffect(() => {
        const handler = (e: any) => {
            e.preventDefault(); // prevent automatic browser prompt
            setDeferredPrompt(e); // store the event
        };

        window.addEventListener("beforeinstallprompt", handler);

        return () => window.removeEventListener("beforeinstallprompt", handler);
    }, []);

    const handleAddToHome = () => {
        if (!deferredPrompt) {
            alert("PWA install not available yet.");
            return;
        }
        deferredPrompt.prompt(); // show browser install prompt
        deferredPrompt.userChoice.then((choiceResult: any) => {
            console.log(choiceResult.outcome); // accepted / dismissed
            setDeferredPrompt(null); // hide the prompt
        });
    };

    return (
        <header className="navbar">
            <div className="navbar-inner">

                {/* Left */}
                <button aria-label="Menu" className="nav-icon">
                    <MenuIcon fontSize="large" />
                </button>

                {/* Right */}
                <div className="nav-actions">
                    {/* Storefront button triggers Add to Home */}
                    <button className="nav-icon" onClick={handleAddToHome}>
                        <StorefrontIcon fontSize="large" />
                    </button>

                    <button className="nav-icon"><FavoriteBorderIcon fontSize="large" /></button>
                    <button className="nav-icon"><PersonOutlineIcon fontSize="large" /></button>
                    <button className="nav-icon"><ShoppingBagIcon fontSize="large" /></button>
                </div>

            </div>
        </header>
    );
}
