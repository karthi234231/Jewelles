/**
 * JsonLd.tsx
 *
 * Reusable React server components for injecting structured data (JSON-LD)
 * into page <head> via a <script> tag. Supports:
 *   - ProductJsonLd   — schema.org Product markup for product detail pages
 *   - WebsiteJsonLd  — schema.org WebSite markup with SearchAction for the homepage
 *   - BreadcrumbJsonLd — schema.org BreadcrumbList markup for breadcrumb trails
 */

import type { JSX } from "react";

/** Base URL resolved from env, falling back to production domain. */
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "https://jojewells.com";

// ─── Types ────────────────────────────────────────────────────────────────────

/** Props for the product structured-data component. */
export interface ProductJsonLdProps {
  product: {
    id: string;
    name: string;
    description?: string;
    price: number;
    oldPrice?: number;
    images: string[];
    category?: string;
  };
  /** Total number of reviews; aggregateRating is omitted when 0 or undefined. */
  reviewCount?: number;
  /** Average star rating (1–5). */
  ratingValue?: number;
}

/** A single step in a breadcrumb trail. */
export interface BreadcrumbItem {
  /** Human-readable label shown in the breadcrumb. */
  name: string;
  /** Absolute URL for this breadcrumb step. */
  url: string;
}

/** Props for the breadcrumb structured-data component. */
export interface BreadcrumbJsonLdProps {
  /** Ordered list of breadcrumb steps, from root to current page. */
  items: BreadcrumbItem[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Serialises a JSON-LD object and wraps it in the standard <script> tag.
 * Uses dangerouslySetInnerHTML so the JSON is emitted verbatim — no escaping
 * issues with special characters in product names/descriptions.
 */
function JsonLdScript({ schema }: { schema: Record<string, unknown> }): JSX.Element {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

// ─── ProductJsonLd ────────────────────────────────────────────────────────────

/**
 * Renders schema.org Product structured data for a product detail page.
 *
 * Includes Offer pricing in INR, optional AggregateRating, Brand and Seller
 * organisation. Omits aggregateRating block when reviewCount is 0 or absent.
 */
export function ProductJsonLd({
  product,
  reviewCount,
  ratingValue,
}: ProductJsonLdProps): JSX.Element {
  const productUrl = `${BASE_URL}/product/${product.id}`;

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(product.description ? { description: product.description } : {}),
    image: product.images,
    brand: {
      "@type": "Brand",
      name: "JOJEWELLS",
    },
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      url: productUrl,
      ...(product.oldPrice
        ? {
            priceValidUntil: new Date(
              new Date().setFullYear(new Date().getFullYear() + 1)
            )
              .toISOString()
              .split("T")[0],
          }
        : {}),
    },
    seller: {
      "@type": "Organization",
      name: "JOJEWELLS",
      url: BASE_URL,
    },
  };

  if (reviewCount && reviewCount > 0 && ratingValue !== undefined) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue,
      reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (product.category) {
    schema.category = product.category;
  }

  return <JsonLdScript schema={schema} />;
}

// ─── WebsiteJsonLd ────────────────────────────────────────────────────────────

/**
 * Renders schema.org WebSite structured data for the homepage.
 *
 * Includes a SearchAction that points to the site's search endpoint so search
 * engines can display a sitelinks search box in results.
 */
export function WebsiteJsonLd(): JSX.Element {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "JOJEWELLS",
    alternateName: "JoJewells — Timeless Elegance",
    url: BASE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${BASE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return <JsonLdScript schema={schema} />;
}

// ─── BreadcrumbJsonLd ─────────────────────────────────────────────────────────

/**
 * Renders schema.org BreadcrumbList structured data.
 *
 * Pass an ordered array of { name, url } objects representing the path from
 * the homepage to the current page. Position indices are 1-based as required
 * by the schema.org spec.
 *
 * @example
 * <BreadcrumbJsonLd
 *   items={[
 *     { name: "Home", url: "https://jojewells.com/" },
 *     { name: "Jhumkas", url: "https://jojewells.com/categories/jhumkas" },
 *     { name: "Royal Rajwadi Jhumka", url: "https://jojewells.com/product/jhumka-001" },
 *   ]}
 * />
 */
export function BreadcrumbJsonLd({ items }: BreadcrumbJsonLdProps): JSX.Element {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return <JsonLdScript schema={schema} />;
}
