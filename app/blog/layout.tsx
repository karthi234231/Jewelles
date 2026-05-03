import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blog | Jewelles",
  description:
    "Expert jewelry care guides, style inspiration, and buying advice from Jewelles — your trusted jewellery store in Visakhapatnam, Andhra Pradesh.",
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
