import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blog | JOJEWELLS",
  description:
    "Expert jewelry care guides, style inspiration, and buying advice from JOJEWELLS — your trusted jewellery store in Bhimavaram, Andhra Pradesh.",
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
