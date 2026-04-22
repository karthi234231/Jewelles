import type { Metadata } from "next";
import { notFound } from "next/navigation";
import products from "@/app/utils/products.json";
import ProductPage from "./ProductPage";
import { ProductJsonLd, BreadcrumbJsonLd } from "@/components/seo/JsonLd";

/** Base URL resolved from env, falling back to production domain. */
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "https://jojewells.com";

// ─── Static params ────────────────────────────────────────────────────────────

/**
 * Pre-renders every product page at build time.
 * Returns the full list of product IDs so Next.js can statically generate
 * each /product/[id] route.
 */
export function generateStaticParams(): { id: string }[] {
  return products.map((p) => ({ id: p.id }));
}

// ─── generateMetadata ─────────────────────────────────────────────────────────

/**
 * Generates per-product <head> metadata consumed by Next.js.
 *
 * Sets the page title, meta description, keyword list, OpenGraph tags,
 * Twitter Card, and canonical URL for each product detail page.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = products.find((p) => p.id === id);

  if (!product) {
    // Return minimal metadata — the page render will call notFound().
    return {
      title: "Product Not Found | JOJEWELLS",
      description: "The product you are looking for could not be found.",
    };
  }

  const canonicalUrl = `${BASE_URL}/product/${product.id}`;

  // Build description: prefer stored description, else synthesise from fields.
  const description =
    product.description?.trim() ||
    `${product.name} — ${product.subtitle ?? ""} | ${
      product.category ?? "Jewelry"
    } collection at JOJEWELLS, Bhimavaram.`.trim();

  // Keywords: tokenise product name + fixed terms.
  const nameWords = product.name
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const keywords: string[] = [
    ...nameWords,
    ...(product.category ? [product.category] : []),
    "jewelry",
    "jewellery",
    "JOJEWELLS",
    "Bhimavaram",
    "silver",
    "gold",
    "handcrafted",
  ].filter((v, i, arr) => arr.indexOf(v) === i); // deduplicate

  // OpenGraph image — use first product image when available.
  const ogImages = product.images[0]
    ? [
        {
          url: product.images[0],
          alt: product.name,
          width: 1080,
          height: 1080,
        },
      ]
    : [];

  return {
    title: `${product.name} | JOJEWELLS — Timeless Elegance`,
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      url: canonicalUrl,
      title: `${product.name} | JOJEWELLS — Timeless Elegance`,
      description,
      siteName: "JOJEWELLS",
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | JOJEWELLS — Timeless Elegance`,
      description,
      images: product.images[0] ? [product.images[0]] : [],
    },
  };
}

// ─── Page component ───────────────────────────────────────────────────────────

/**
 * Server component that renders the product detail page.
 *
 * Resolves the product from the JSON catalogue, injects JSON-LD structured
 * data (Product + Breadcrumb schemas), and delegates visual rendering to the
 * client-side <ProductPage> component.
 *
 * Calls notFound() for unknown product IDs so Next.js returns a proper 404.
 */
export default async function ProductRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = products.find((p) => p.id === id);

  if (!product) {
    notFound();
  }

  // Pass up to 4 related products from the same category (excluding current).
  const relatedProducts = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);

  const productUrl = `${BASE_URL}/product/${product.id}`;
  const categoryLabel = product.category
    ? product.category
        .split("-")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ")
    : "Collections";

  return (
    <>
      {/* Product structured data */}
      <ProductJsonLd product={product} />

      {/* Breadcrumb structured data */}
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: `${BASE_URL}/` },
          {
            name: categoryLabel,
            url: `${BASE_URL}/categories/${product.category ?? "collections"}`,
          },
          { name: product.name, url: productUrl },
        ]}
      />

      <ProductPage product={product} relatedProducts={relatedProducts} />
    </>
  );
}
