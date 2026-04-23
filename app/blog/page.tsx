import Link from "next/link";
import { getAllPosts, getFeaturedPosts, type BlogPost } from "@/lib/blog";
import "@/styles/pages/blog.css";

// Category emoji placeholder map (used when no real cover image is available)
const CATEGORY_EMOJI: Record<string, string> = {
  "Care Guide": "✨",
  "Style Guide": "💎",
  "Buying Guide": "📏",
};

function BlogCard({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`} className="blog-card" aria-label={`Read: ${post.title}`}>
      <div className="blog-card-cover">
        <div className="blog-card-cover-placeholder" aria-hidden="true">
          {CATEGORY_EMOJI[post.category] ?? "💍"}
        </div>
      </div>
      <div className="blog-card-body">
        <div className="blog-card-meta">
          <span className="blog-category-badge">{post.category}</span>
          <span className="blog-read-time">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {post.readTime} read
          </span>
        </div>
        <h2 className="blog-card-title">{post.title}</h2>
        <p className="blog-card-excerpt">{post.excerpt}</p>
        <div className="blog-card-footer">
          <span className="blog-card-date">{post.date}</span>
          <span className="blog-read-link">
            Read Article
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </span>
        </div>
      </div>
    </Link>
  );
}

function FeaturedCard({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`} className="blog-featured-card" aria-label={`Featured: ${post.title}`}>
      <div className="blog-featured-cover">
        <div className="blog-featured-cover-placeholder" aria-hidden="true">
          {CATEGORY_EMOJI[post.category] ?? "💍"}
        </div>
        <span className="blog-featured-badge">Featured</span>
      </div>
      <div className="blog-featured-body">
        <div className="blog-card-meta">
          <span className="blog-category-badge">{post.category}</span>
          <span className="blog-read-time">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {post.readTime} read
          </span>
        </div>
        <h2 className="blog-featured-title">{post.title}</h2>
        <p className="blog-featured-excerpt">{post.excerpt}</p>
        <span className="blog-read-link">
          Read Article
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </span>
      </div>
    </Link>
  );
}

export default function BlogIndexPage() {
  const allPosts = getAllPosts();
  const featuredPosts = getFeaturedPosts();
  const nonFeaturedPosts = allPosts.filter((p) => !p.featured);

  return (
    <main className="blog-page page-with-bottom-nav">
      {/* Hero */}
      <section className="blog-hero">
        <span className="blog-hero-eyebrow">JOJEWELLS Journal</span>
        <h1>Jewelry Care &amp; Style Guides</h1>
        <p className="blog-hero-desc">
          Expert tips on caring for your jewelry, seasonal style inspiration, and
          practical buying guides — written for jewelry lovers across India.
        </p>
      </section>

      {/* Main content */}
      <div className="blog-content">
        {/* Featured articles */}
        {featuredPosts.length > 0 && (
          <section aria-label="Featured articles">
            <h2 className="blog-section-heading">Featured Articles</h2>
            <div className="blog-featured-strip">
              {featuredPosts.map((post) => (
                <FeaturedCard key={post.slug} post={post} />
              ))}
            </div>
          </section>
        )}

        {/* All remaining articles */}
        {nonFeaturedPosts.length > 0 && (
          <section aria-label="All articles">
            <h2 className="blog-section-heading">More Articles</h2>
            <div className="blog-grid">
              {nonFeaturedPosts.map((post) => (
                <BlogCard key={post.slug} post={post} />
              ))}
            </div>
          </section>
        )}

        {allPosts.length === 0 && (
          <div className="blog-empty">
            <div className="blog-empty-icon" aria-hidden="true">📖</div>
            <p>No articles published yet. Check back soon!</p>
            <Link href="/" className="blog-back-link">← Back to Home</Link>
          </div>
        )}
      </div>
    </main>
  );
}
