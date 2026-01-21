import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import "@/styles/globals.css";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { CartProvider } from "@/context/CartContext";
import WhatsAppBtn from "@/components/layout/FloatingWhatsAppButton";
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#ffcc00" />
        <link rel="icon" href="/icons/icon-192x192.png" />
      </head>

      <body>
        {/* 🔥 CartProvider MUST be the top wrapper */}
        <CartProvider>
          <Navbar />
          {children}
          <Footer />
         <WhatsAppBtn />
        </CartProvider>
      </body>
    </html>
  );
}
