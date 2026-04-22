import type { MetadataRoute } from "next";
import products from "@/app/utils/products.json";

/** Base URL resolved from env, falling back to production domain. */
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "https://jojewells.com";

/**
 * Generates the XML sitemap for the entire site, covering static pages,
 * all product detail pages, and all unique category pages.
 *
 * Next.js automatically serves this at /sitemap.xml.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  // ── Static routes ────────────────────────────────────────────────────────
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/collections`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/gift-finder`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/how-to-order`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/wishlist`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/cart`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.4,
    },
  ];

  // ── Product pages ─────────────────────────────────────────────────────────
  const productRoutes: MetadataRoute.Sitemap = products.map((product) => ({
    url: `${BASE_URL}/product/${product.id}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  // ── Category pages (unique slugs derived from products) ───────────────────
  const uniqueCategories = Array.from(
    new Set(products.map((p) => p.category).filter(Boolean))
  );

  const categoryRoutes: MetadataRoute.Sitemap = uniqueCategories.map(
    (slug) => ({
      url: `${BASE_URL}/categories/${slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    })
  );

  return [...staticRoutes, ...productRoutes, ...categoryRoutes];
}
