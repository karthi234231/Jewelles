import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "@/styles/globals.css";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import BottomNav from "@/components/layout/BottomNav";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { LanguageProvider } from "@/context/LanguageContext";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import WhatsAppBtn from "@/components/layout/FloatingWhatsAppButton";
import SplashProvider from "./loading"; // your splash provider

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-heading",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "JOJEWELLS",
  description: "Timeless Jewellery Collection",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
      <body>
        <a
          href="#main-content"
          style={{
            position: "absolute",
            top: "-100%",
            left: "8px",
            zIndex: 9999,
            background: "#832729",
            color: "#fff",
            padding: "8px 16px",
            borderRadius: "0 0 8px 8px",
            fontWeight: 700,
            fontSize: "14px",
            transition: "top 0.2s",
          }}
          onFocus={(e) => { e.currentTarget.style.top = "0"; }}
          onBlur={(e) => { e.currentTarget.style.top = "-100%"; }}
        >
          Skip to main content
        </a>
        <LanguageProvider>
          <SplashProvider>
            <WishlistProvider>
              <CartProvider>
                <Navbar />
                <div id="main-content">{children}</div>
                <Footer />
                <WhatsAppBtn />
                <BottomNav />
                {/* Floating language switcher — bottom-right, above BottomNav on mobile */}
                <div className="lang-switcher-float">
                  <LanguageSwitcher />
                </div>
              </CartProvider>
            </WishlistProvider>
          </SplashProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
