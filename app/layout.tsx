import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "@/styles/globals.css";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { CartProvider } from "@/context/CartContext";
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
        <SplashProvider>
          <CartProvider>
            <Navbar />
            {children}
            <Footer />
            <WhatsAppBtn />
          </CartProvider>
        </SplashProvider>
      </body>
    </html>
  );
}
