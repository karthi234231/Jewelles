import type { MetadataRoute } from "next";

/** Base URL resolved from env, falling back to production domain. */
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "https://jojewells.com";

/**
 * Generates the robots.txt for the site.
 *
 * - Allows all crawlers on all public routes.
 * - Disallows crawling of /api/ and /admin/ paths.
 * - Points crawlers to the XML sitemap.
 *
 * Next.js automatically serves this at /robots.txt.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/"],
      },
    ],
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
