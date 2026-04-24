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
import ArticleIcon from "@mui/icons-material/Article";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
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
            href: "/blog",
            label: "Blog",
            ariaLabel: "Go to Blog",
            activeIcon: <ArticleIcon fontSize="small" />,
            inactiveIcon: <ArticleOutlinedIcon fontSize="small" />,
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
