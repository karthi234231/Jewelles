import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Wishlist | JOJEWELLS — Timeless Elegance",
  description:
    "A shared wishlist from JOJEWELLS — discover beautiful jewellery handpicked just for you.",
};

export default function WishlistShareLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
