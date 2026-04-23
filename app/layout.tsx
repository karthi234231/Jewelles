import type { Metadata, Viewport } from "next";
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
import SkipLink from "@/components/common/SkipLink";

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
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "JOJEWELLS",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#832729",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
      <body>
        <SkipLink />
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
