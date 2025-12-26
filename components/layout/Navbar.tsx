"use client";

import MenuIcon from "@mui/icons-material/Menu";
import StorefrontIcon from "@mui/icons-material/Storefront";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import "@/styles/navbar.css";

export default function Navbar() {
    return (
        <header className="navbar">
            <div className="navbar-inner">

                {/* Left */}
                <button aria-label="Menu" className="nav-icon">
                    <MenuIcon fontSize="large" />
                </button>

                {/* Right */}
                <div className="nav-actions">
                    <button className="nav-icon"><StorefrontIcon fontSize="large" /></button>
                    <button className="nav-icon"><FavoriteBorderIcon fontSize="large" /></button>
                    <button className="nav-icon"><PersonOutlineIcon fontSize="large" /></button>
                    <button className="nav-icon"><ShoppingBagIcon fontSize="large" /></button>
                </div>

            </div>
        </header>
    );
}
