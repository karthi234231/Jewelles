"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import HomeIcon from "@mui/icons-material/Home";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import SearchIcon from "@mui/icons-material/Search";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import GridViewIcon from "@mui/icons-material/GridView";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import "@/styles/components/bottomnav.css";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useLanguage } from "@/context/LanguageContext";

interface NavItem {
    href: string;
    label: string;
    ariaLabel: string;
    activeIcon: React.ReactNode;
    inactiveIcon: React.ReactNode;
    badge?: number;
}

export default function BottomNav() {
    const pathname = usePathname();
    const { cartCount } = useCart();
    const { wishlistCount } = useWishlist();
    const { t } = useLanguage();

    const navItems: NavItem[] = [
        {
            href: "/",
            label: t("home"),
            ariaLabel: "Go to Home",
            activeIcon: <HomeIcon fontSize="small" />,
            inactiveIcon: <HomeOutlinedIcon fontSize="small" />,
        },
        {
            href: "/search",
            label: t("search"),
            ariaLabel: "Go to Search",
            activeIcon: <SearchIcon fontSize="small" />,
            inactiveIcon: <SearchOutlinedIcon fontSize="small" />,
        },
        {
            href: "/collections",
            label: t("collections"),
            ariaLabel: "Go to Collections",
            activeIcon: <GridViewIcon fontSize="small" />,
            inactiveIcon: <GridViewIcon fontSize="small" />,
        },
        {
            href: "/wishlist",
            label: t("wishlist"),
            ariaLabel: `Go to Wishlist${wishlistCount > 0 ? `, ${wishlistCount} item${wishlistCount > 1 ? "s" : ""}` : ""}`,
            activeIcon: <FavoriteIcon fontSize="small" />,
            inactiveIcon: <FavoriteBorderIcon fontSize="small" />,
            badge: wishlistCount > 0 ? wishlistCount : undefined,
        },
        {
            href: "/cart",
            label: t("cart"),
            ariaLabel: `Go to Cart${cartCount > 0 ? `, ${cartCount} item${cartCount > 1 ? "s" : ""}` : ""}`,
            activeIcon: <ShoppingBagIcon fontSize="small" />,
            inactiveIcon: <ShoppingBagOutlinedIcon fontSize="small" />,
            badge: cartCount > 0 ? cartCount : undefined,
        },
        {
            href: "/try-on",
            label: "Try On",
            ariaLabel: "Virtual Try-On — see jewellery on you",
            activeIcon: (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2a5 5 0 1 1 0 10A5 5 0 0 1 12 2zm0 12c5.33 0 8 2.67 8 4v2H4v-2c0-1.33 2.67-4 8-4z" opacity="0.3"/>
                    <circle cx="12" cy="7" r="3"/>
                    <path d="M20 17c0-1.33-2.67-4-8-4s-8 2.67-8 4v1h16v-1z"/>
                </svg>
            ),
            inactiveIcon: (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                </svg>
            ),
        },
    ];

    // Product detail pages have their own Buy Now / Add to Cart bar
    if (pathname.startsWith("/product/")) return null;

    return (
        <nav className="bottom-nav" aria-label="Bottom navigation">
            {navItems.map((item) => {
                const isActive =
                    item.href === "/"
                        ? pathname === "/"
                        : pathname.startsWith(item.href);

                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`bottom-nav-item${isActive ? " active" : ""}`}
                        aria-label={item.ariaLabel}
                        aria-current={isActive ? "page" : undefined}
                    >
                        <span className="bottom-nav-icon">
                            {isActive ? item.activeIcon : item.inactiveIcon}
                            {item.badge !== undefined && item.badge > 0 && (
                                <span className="bottom-nav-badge">
                                    {item.badge}
                                </span>
                            )}
                        </span>
                        <span className="bottom-nav-label">{item.label}</span>
                    </Link>
                );
            })}
        </nav>
    );
}
