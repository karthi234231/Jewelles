import type { Metadata, Viewport } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "@/styles/globals.css";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { LanguageProvider } from "@/context/LanguageContext";
import ConditionalLayout from "@/components/layout/ConditionalLayout";
import SplashProvider from "./loading";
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
  title: "Jewelles",
  description: "Timeless Jewellery Collection",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Jewelles",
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
                <ConditionalLayout>
                  {children}
                </ConditionalLayout>
              </CartProvider>
            </WishlistProvider>
          </SplashProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
