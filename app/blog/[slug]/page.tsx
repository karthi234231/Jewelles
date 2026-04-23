import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllPosts, getPostBySlug } from "@/lib/blog";
import productsData from "@/app/utils/products.json";
import "@/styles/pages/blog.css";

// ---- Types ----
interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: string;
  price: number;
  oldPrice?: number;
  images: string[];
  description?: string;
}

// ---- Static generation ----
export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

// ---- Metadata ----
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) {
    return { title: "Article Not Found | JOJEWELLS Blog" };
  }
  return {
    title: `${post.title} | JOJEWELLS Blog`,
    description: post.excerpt.slice(0, 160),
  };
}

// ---- Category emoji placeholder ----
const CATEGORY_EMOJI: Record<string, string> = {
  "Care Guide": "✨",
  "Style Guide": "💎",
  "Buying Guide": "📏",
};

// ---- Related product card ----
function RelatedProductCard({ product }: { product: Product }) {
  const savings =
    product.oldPrice && product.oldPrice > product.price
      ? product.oldPrice - product.price
      : 0;

  return (
    <Link
      href={`/product/${product.id}`}
      className="blog-product-card"
      aria-label={`View ${product.name}`}
    >
      <div className="blog-product-img">
        {product.images && product.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.images[0]}
            alt={product.name}
            loading="lazy"
            width={320}
            height={320}
          />
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "40px",
              background: "linear-gradient(135deg, #f0e8d6, #e4c98e)",
            }}
            aria-hidden="true"
          >
            💍
          </div>
        )}
      </div>
      <div className="blog-product-info">
        <p className="blog-product-name">{product.name}</p>
        <p className="blog-product-subtitle">{product.subtitle}</p>
        <div className="blog-product-price-row">
          <span className="blog-product-price">₹{product.price.toLocaleString("en-IN")}</span>
          {savings > 0 && product.oldPrice && (
            <span className="blog-product-old-price">
              ₹{product.oldPrice.toLocaleString("en-IN")}
            </span>
          )}
        </div>
        <span className="blog-product-btn">View Product</span>
      </div>
    </Link>
  );
}

// ---- Page ----
export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const allProducts = productsData as Product[];
  const relatedProducts = post.relatedProducts
    .map((id) => allProducts.find((p) => p.id === id))
    .filter((p): p is Product => p !== undefined);

  const categoryEmoji = CATEGORY_EMOJI[post.category] ?? "💍";

  return (
    <main className="blog-article-page page-with-bottom-nav">
      {/* Breadcrumb */}
      <nav className="blog-breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="blog-breadcrumb-sep" aria-hidden="true">›</span>
        <Link href="/blog">Blog</Link>
        <span className="blog-breadcrumb-sep" aria-hidden="true">›</span>
        <span className="blog-breadcrumb-current">{post.title}</span>
      </nav>

      {/* Article header */}
      <header className="blog-article-header">
        <div className="blog-article-meta">
          <span className="blog-category-badge">{post.category}</span>
          <span className="blog-read-time">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {post.readTime} read
          </span>
        </div>
        <h1 className="blog-article-title">{post.title}</h1>
        <div className="blog-article-byline">
          <span>JOJEWELLS Journal</span>
          <span className="blog-article-byline-dot" aria-hidden="true">·</span>
          <span>{post.date}</span>
          {post.tags.slice(0, 2).map((tag) => (
            <span key={tag} className="blog-tag">{tag}</span>
          ))}
        </div>
      </header>

      {/* Cover image / placeholder */}
      <div className="blog-article-cover">
        <div className="blog-article-cover-img">
          <div className="blog-article-cover-placeholder" aria-hidden="true">
            {categoryEmoji}
          </div>
        </div>
      </div>

      {/* Article content */}
      <article className="blog-article-body">
        <div
          className="blog-article-content"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />
      </article>

      {/* Tags */}
      {post.tags.length > 0 && (
        <div className="blog-tags">
          <span className="blog-tags-label">Tags:</span>
          {post.tags.map((tag) => (
            <span key={tag} className="blog-tag">
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Shop the Look */}
      {relatedProducts.length > 0 && (
        <section className="blog-shop-look" aria-label="Shop the Look">
          <h2 className="blog-shop-look-heading">Shop the Look</h2>
          <p className="blog-shop-look-sub">
            Products featured or relevant to this article — available now at JOJEWELLS.
          </p>
          <div className="blog-related-products">
            {relatedProducts.map((product) => (
              <RelatedProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Back navigation */}
      <nav className="blog-article-nav" aria-label="Article navigation">
        <Link href="/blog" className="blog-back-link">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to Blog
        </Link>
      </nav>
    </main>
  );
}
